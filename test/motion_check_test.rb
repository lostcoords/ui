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

    test "a transition or animation over 400ms is long, unless it is a sheet, a highlight or a loop" do
      assert_equal [ [ :long_duration, ".a" ] ], kinds(".a { transition: opacity var(--lc-duration-row, 500ms) ease; transition-duration: 500ms }").uniq.first(1)
      assert_equal [ [ :long_duration, ".a" ] ], kinds(".a { animation: pop 450ms var(--lc-ease-standard) } @keyframes pop { from { translate: 0 8px } to { translate: 0 } }").uniq - [ [ :literal_duration, ".a" ], [ :reduced_motion, ".a" ] ]
      assert_empty kinds(":root { --lc-duration-sheet: 420ms } @media (prefers-reduced-motion: no-preference) { .a { transition: translate var(--lc-duration-sheet) var(--lc-ease-sheet) } }")
      assert_empty kinds(".a { animation: wash 1.2s var(--lc-ease-standard) } @keyframes wash { from { background-color: gold } to { background-color: transparent } }").reject { it.first == :literal_duration }
      assert_empty kinds(".a { animation: spin 2s ease-in-out infinite } @keyframes spin { to { rotate: 1turn } }").reject { it.first == :reduced_motion }
      assert_empty kinds(".a { transition: color var(--lc-duration-hover-out) }")
    end

    test "a duration written as a number is a finding, a token is not, and the data-motion reset is not" do
      assert_includes kinds(".a { transition: color 200ms }"), [ :literal_duration, ".a" ]
      assert_empty kinds(".a { transition: color var(--lc-duration-hover-out) } .b { transition-duration: 0s }")
      assert_empty kinds(".a { transition: color 150ms } ", skip_kit: false, allow: { "literal_duration:.a" => "a third-party widget" })
    end

    test "a hover fill that fades in is a finding; instant in is not" do
      fade = ".row { transition: background-color var(--lc-duration-hover-out) } .row:hover { background-color: red }"
      assert_equal [ [ :hover_fade_in, ".row:hover" ] ], kinds(fade)
      assert_equal [ [ :hover_fade_in, ".row.is-open:active" ] ], kinds(fade.sub(".row:hover", ".row.is-open:active"))
      assert_empty kinds(fade.sub("{ background-color: red }", "{ background-color: red; transition-duration: 0s }"))
      assert_empty kinds(".row:hover { background-color: red }")
      assert_empty kinds(".row { transition: opacity var(--lc-duration-hover-out) } .row:hover { background-color: red }")
      assert_equal [ [ :hover_fade_in, ".btn:hover" ] ], kinds(".btn { transition-property: color, background-color; transition-duration: var(--lc-duration-hover-out) } .btn:hover { color: red }")
    end

    test "linear is for constant motion, and ease-in is not for an enter" do
      assert_equal [ [ :linear, ".a" ] ], kinds(".a { transition: width var(--lc-duration-row) linear }")
      assert_equal [ [ :linear, ".a" ] ], kinds(".a { animation: fade var(--lc-duration-row) linear } @keyframes fade { from { opacity: 0 } }")
      assert_empty kinds(":root { --spring: linear(0, 0.6 20%, 1) } .a { transition: scale var(--lc-duration-row) var(--spring) }")
      assert_empty kinds(".a { animation: bar 3s linear infinite } @keyframes bar { to { opacity: 1 } }")
      assert_empty kinds(".a { animation: fade var(--lc-duration-row) linear; animation-timeline: scroll() } @keyframes fade { from { opacity: 0 } }")
      assert_equal [ [ :ease_in, ".a" ] ], kinds(".a { animation: fade var(--lc-duration-row) ease-in } @keyframes fade { from { opacity: 0 } to { opacity: 1 } }")
      assert_empty kinds(".a { animation: fade var(--lc-duration-row) ease-in-out } @keyframes fade { from { opacity: 0 } to { opacity: 1 } }")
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
      message = MotionCheck.new(".a { transition: width var(--lc-duration-row) linear }").findings.first.to_s
      assert_includes message, "var(--lc-ease-standard)"
      assert_includes message, %(allow: "motion:linear:.a")

      assert_raises(ArgumentError) { MotionCheck.new("", allow: { "linear:.a" => "" }) }
      assert_empty MotionCheck.new(".a { transition: width var(--lc-duration-row) linear }", allow: { "linear:.a" => "a progress bar" }).findings
      assert_equal [ :stale_allow ], MotionCheck.new(".b { color: red }", allow: { "linear:.a" => "a progress bar" }).findings.map(&:kind)
    end

    test "assert_lc_motion builds the stylesheet at path: and fails with the fix" do
      Dir.mktmpdir do |dir|
        File.write("#{dir}/app.css", ".bar { transition: width var(--lc-duration-row) linear; }")
        failure = assert_raises(Minitest::Assertion) { assert_lc_motion(root: dir, path: "#{dir}/app.css") }

        assert_includes failure.message, "`.bar` uses linear"
        assert_includes failure.message, "var(--lc-ease-standard)"
        with_allow("motion:linear:.bar" => "a progress bar fills at a constant rate") { assert_lc_motion(root: dir, path: "#{dir}/app.css") }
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
