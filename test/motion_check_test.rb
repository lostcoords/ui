require "test_helper"
require "open3"
require "tailwindcss/ruby"
require "lostcoords/ui/test/motion_assertions"

module Lostcoords::Ui
  # The motion rules of the Motion guide, as MotionCheck reads them in a built stylesheet.
  class MotionCheckTest < ActiveSupport::TestCase
    include Test::MotionAssertions

    ENTRY = Lostcoords::Ui::Engine.root.join("app/assets/tailwind/lostcoords_ui/engine.css")

    def kinds(css, **) = MotionCheck.new(css, **).findings.map { [ it.kind, it.selector ] }

    test "length, curve, hover fades and literal durations are the app's choice" do
      assert_empty kinds(".a { transition: opacity 900ms linear } .a:hover { opacity: 0.8 }")
      assert_empty kinds(".row { transition: background-color 600ms ease-in } .row:hover { background-color: red }")
      assert_empty kinds("@media (prefers-reduced-motion: no-preference) { .a { animation: drop 1.4s ease-in } } @keyframes drop { from { opacity: 0; translate: 0 -4rem } }")
      assert_equal [ [ :reduced_motion, ".a" ] ], kinds(".a { animation: drop 1.4s ease-in } @keyframes drop { from { opacity: 0; translate: 0 -4rem } }")
    end

    test "a keyframe that moves runs only for people who allow motion" do
      moving = "@keyframes rise { from { translate: 0 8px; opacity: 0 } to { translate: 0 } }"
      assert_equal [ [ :reduced_motion, ".a" ] ], kinds(".a { animation: rise var(--lc-duration-row) var(--lc-ease-decelerate) } #{moving}")
      assert_empty kinds("@media (prefers-reduced-motion: no-preference) { .a { animation: rise var(--lc-duration-row) var(--lc-ease-decelerate) } } #{moving}")
      assert_empty kinds(".a { animation: rise var(--lc-duration-row) var(--lc-ease-decelerate) } @media (prefers-reduced-motion: reduce) { .a { animation: none } } #{moving}")
      assert_empty kinds(".a { animation: rise var(--lc-duration-row) var(--lc-ease-decelerate) } html[data-motion=reduced] .a { animation: none } #{moving}")
      assert_empty kinds(".a { animation: fade var(--lc-duration-row) var(--lc-ease-decelerate) } @keyframes fade { from { opacity: 0 } }")
    end

    test "a reset that forces durations to nothing is a finding" do
      assert_equal [ [ :forced_duration, "*" ] ], kinds("@media (prefers-reduced-motion: reduce) { * { animation-duration: 1ms !important } }")
      assert_empty kinds("* { animation-duration: 1ms }")
    end

    test "max-height animated to a cap is a finding" do
      assert_equal [ [ :guessed_cap, ".a" ] ], kinds(".a { transition: max-height var(--lc-duration-row) var(--lc-ease-standard); max-height: 0 } .a.open { max-height: 40rem }")
      assert_empty kinds(".a { transition: height var(--lc-duration-row) var(--lc-ease-standard); interpolate-size: allow-keywords }")
    end

    test "each finding names its fix and its allow key, and an allowed one needs its reason" do
      message = MotionCheck.new(".a { transition: max-height var(--lc-duration-row) var(--lc-ease-standard) }").findings.first.to_s
      assert_includes message, "interpolate-size"
      assert_includes message, %(allow: "motion:guessed_cap:.a")

      assert_raises(ArgumentError) { MotionCheck.new("", allow: { "guessed_cap:.a" => "" }) }
      assert_empty MotionCheck.new(".a { transition: max-height var(--lc-duration-row) var(--lc-ease-standard) }", allow: { "guessed_cap:.a" => "the content is always this tall" }).findings
      assert_equal [ :stale_allow ], MotionCheck.new(".b { color: red }", allow: { "guessed_cap:.a" => "the content is always this tall" }).findings.map(&:kind)
    end

    test "assert_lc_motion builds the stylesheet at path: and fails with the fix" do
      Dir.mktmpdir do |dir|
        File.write("#{dir}/app.css", ".bar { transition: max-height var(--lc-duration-row) var(--lc-ease-standard); }")
        failure = assert_raises(Minitest::Assertion) { assert_lc_motion(root: dir, path: "#{dir}/app.css") }

        assert_includes failure.message, "`.bar` animates max-height"
        assert_includes failure.message, "interpolate-size"
        with_allow("motion:guessed_cap:.bar" => "the content is always this tall") { assert_lc_motion(root: dir, path: "#{dir}/app.css") }
      end
    end

    test "the kit's own stylesheet has no motion finding" do
      css = build(%(@import "tailwindcss/theme.css" layer(theme);\n@import "#{ENTRY}";))

      # These guards work across selectors or through a custom property.
      allow = {
        "reduced_motion:.lc-card" => "only .lc-card--interactive translates, and its hover and data-hovered poses are under motion-safe",
        "reduced_motion:.lc-picker-panel" => "motion-reduce sets the shared opening and closing pose --_lc-picker-panel-from to none"
      }
      assert_equal [], MotionCheck.new(css, allow:).findings.map(&:to_s)
    end

    test "the data-motion tiers zero every duration token" do
      theme = Lostcoords::Ui::Engine.root.join("packages/ui/css/theme.css").read
      durations = theme.scan(/^\s*(--lc-duration-[\w-]+):/).flatten.uniq
      none = theme[/html\[data-motion="none"\] \{(.*?)\}/m, 1]

      assert_operator durations.size, :>=, 11
      assert_equal [], durations.reject { |name| none.match?(/#{Regexp.escape(name)}: 0s;/) }
    end

    test "reduced motion caps the durations that move or fade at the feedback time" do
      theme = Lostcoords::Ui::Engine.root.join("packages/ui/css/theme.css").read
      reduced = theme[/prefers-reduced-motion: reduce\) \{\s*:root \{(.*?)\}/m, 1]
      tier = theme[/html\[data-motion="reduced"\] \{(.*?)\}/m, 1]
      names = %w[hover-out enter-sm exit-sm row modal-in modal-out sheet sheet-exit]

      [ reduced, tier ].each do |block|
        assert_equal [], names.reject { |name| block.include?("--lc-duration-#{name}: var(--lc-duration-feedback);") }
      end
    end

    private
      def build(input)
        Dir.mktmpdir do |dir|
          File.write("#{dir}/in.css", input)
          _, error, status = Open3.capture3(Tailwindcss::Ruby.executable, "-i", "#{dir}/in.css", "-o", "#{dir}/out.css", "--minify")
          assert status.success?, error
          File.read("#{dir}/out.css")
        end
      end
  end
end
