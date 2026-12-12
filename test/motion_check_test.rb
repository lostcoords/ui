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
      assert_empty kinds(":root { --lc-duration-sheet: 420ms } .a { transition: translate var(--lc-duration-sheet) var(--lc-ease-sheet) }")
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
      assert_includes message, %(allow key "linear:.a")

      assert_raises(ArgumentError) { MotionCheck.new("", allow: { "linear:.a" => "" }) }
      assert_empty MotionCheck.new(".a { transition: width var(--lc-duration-row) linear }", allow: { "linear:.a" => "a progress bar" }).findings
      assert_equal [ :stale_allow ], MotionCheck.new(".b { color: red }", allow: { "linear:.a" => "a progress bar" }).findings.map(&:kind)
    end

    test "assert_lc_motion builds the stylesheet at path: and fails with the fix" do
      Dir.mktmpdir do |dir|
        File.write("#{dir}/app.css", ".bar { transition: width var(--lc-duration-row) linear; }")
        failure = assert_raises(Minitest::Assertion) { assert_lc_motion(root: dir, path: "#{dir}/app.css", allow: {}) }

        assert_includes failure.message, "`.bar` uses linear"
        assert_includes failure.message, "var(--lc-ease-standard)"
        assert_lc_motion(root: dir, path: "#{dir}/app.css", allow: { "linear:.bar" => "a progress bar fills at a constant rate" })
      end
    end

    MOVE = "B14 moves this onto the tokens".freeze

    # The kit's own stylesheet, until B14 moves its transitions onto the tokens: each finding it still
    # has is allowed with the reason, so B14 has the list to clear and no new one can arrive.
    KIT_ALLOWED = {
      "long_duration:.lc-app-header>[data-slot=app-header-bar]" => MOVE,
      "hover_fade_in:.lc-avatar-badge--control:hover" => MOVE,
      "hover_fade_in:.lc-choice--card:where(:not(:disabled,[aria-disabled=true],label:has(:disabled))):active" => MOVE,
      "hover_fade_in:.lc-choice--card:hover:where(:not(:disabled,[aria-disabled=true],label:has(:disabled)))" => MOVE,
      "long_duration:.lc-collapsible::details-content" => MOVE,
      "literal_duration:.lc-collapsible[data-closing]::details-content" => MOVE,
      "literal_duration:.lc-dialog" => MOVE,
      "literal_duration:.lc-dialog::backdrop" => MOVE,
      "hover_fade_in:.lc-picker-option:where(:not(:disabled,[aria-disabled=true],label:has(:disabled))):active" => MOVE,
      "hover_fade_in:.lc-picker-option:hover:where(:not(:disabled,[aria-disabled=true],label:has(:disabled)))" => MOVE,
      "hover_fade_in:[data-slot=emoji-picker-grid]>button:where(:not(:disabled,[aria-disabled=true],label:has(:disabled))):active" => MOVE,
      "hover_fade_in:[data-slot=emoji-picker-grid]>button:hover:where(:not(:disabled,[aria-disabled=true],label:has(:disabled)))" => MOVE,
      "hover_fade_in:.lc-search-trigger:where(:not(:disabled,[aria-disabled=true],label:has(:disabled))):active" => MOVE,
      "hover_fade_in:.lc-search-trigger:hover:where(:not(:disabled,[aria-disabled=true],label:has(:disabled)))" => MOVE,
      "hover_fade_in:.lc-search-trigger:is(:hover,:active)" => MOVE,
      "literal_duration:[data-slot=dock-actions]" => MOVE,
      "long_duration::popover-open:not([data-closing])>[data-slot=dock-action]" => MOVE,
      "literal_duration::popover-open:not([data-closing])>[data-slot=dock-action]" => MOVE,
      "hover_fade_in:.lc-button:not(:disabled,[aria-disabled=true]):active" => MOVE,
      "hover_fade_in:.lc-button:hover:not(:disabled,[aria-disabled=true])" => MOVE,
      "hover_fade_in:.lc-icon-button:not(:disabled,[aria-disabled=true]):active" => MOVE,
      "hover_fade_in:.lc-icon-button:hover:not(:disabled,[aria-disabled=true])" => MOVE,
      "hover_fade_in:.lc-select-trigger:not(:disabled,[aria-disabled=true]):active" => MOVE,
      "hover_fade_in:.lc-select-trigger:hover:not(:disabled,[aria-disabled=true])" => MOVE,
      "hover_fade_in:.lc-toggle:not(:disabled,[aria-disabled=true]):active" => MOVE,
      "hover_fade_in:.lc-toggle:hover:not(:disabled,[aria-disabled=true])" => MOVE,
      "hover_fade_in:.lc-file-drop:is(:hover,[data-dragging]):not(:has(:disabled))" => MOVE,
      "hover_fade_in:.lc-list-row:is(a,:has(.lc-link--stretch)):where(:not(:disabled,[aria-disabled=true],label:has(:disabled))):active" => MOVE,
      "hover_fade_in:.lc-list-row:is(a,:has(.lc-link--stretch)):hover:where(:not(:disabled,[aria-disabled=true],label:has(:disabled)))" => MOVE,
      "hover_fade_in::is(button,summary).lc-list-item:where(:not(:disabled,[aria-disabled=true],label:has(:disabled))):active" => MOVE,
      "hover_fade_in::is(button,summary).lc-list-item:hover:where(:not(:disabled,[aria-disabled=true],label:has(:disabled)))" => MOVE,
      "hover_fade_in:.lc-list-choice:where(:not(:disabled,[aria-disabled=true],label:has(:disabled))):active" => MOVE,
      "hover_fade_in:.lc-list-choice:hover:where(:not(:disabled,[aria-disabled=true],label:has(:disabled)))" => MOVE,
      "hover_fade_in:.lc-list-field .lc-input--plain:is([type=date],[type=time]):is(:hover,:focus-visible,:active)" => MOVE,
      "hover_fade_in:.lc-row-link:where(:not(:disabled,[aria-disabled=true],label:has(:disabled))):active" => MOVE,
      "hover_fade_in:.lc-row-link:hover:where(:not(:disabled,[aria-disabled=true],label:has(:disabled)))" => MOVE,
      "hover_fade_in:.lc-pager:not(.lc-pager--icons)>a:where(:not(:disabled,[aria-disabled=true],label:has(:disabled))):active" => MOVE,
      "hover_fade_in:.lc-pager:not(.lc-pager--icons)>a:hover:where(:not(:disabled,[aria-disabled=true],label:has(:disabled)))" => MOVE,
      "hover_fade_in:.lc-menu-item:where(:not(:disabled,[aria-disabled=true],label:has(:disabled))):active" => MOVE,
      "hover_fade_in:.lc-menu-item:hover:where(:not(:disabled,[aria-disabled=true],label:has(:disabled)))" => MOVE,
      "long_duration:.lc-reveal:where(html:not([data-motion=none],[data-motion=reduced]) *)" => MOVE,
      "hover_fade_in:.lc-card:has(.lc-link--stretch):hover" => MOVE,
      "forced_duration:*" => MOVE,
      "forced_duration::before" => MOVE,
      "forced_duration::after" => MOVE
    }.freeze

    test "the kit's own stylesheet has no motion finding that B14 hasn't listed" do
      css = build(%(@import "tailwindcss/theme.css" layer(theme);\n@import "#{ENTRY}";))

      assert_equal [], MotionCheck.new(css, allow: KIT_ALLOWED).findings.map(&:to_s)
    end

    test "the data-motion tiers zero every duration token" do
      theme = Lostcoords::Ui::Engine.root.join("app/assets/tailwind/lostcoords/ui/theme.css").read
      durations = theme.scan(/^\s*(--lc-duration-[\w-]+):/).flatten.uniq
      none = theme[/html\[data-motion="none"\] \{(.*?)\}/m, 1]

      assert_operator durations.size, :>=, 11
      assert_equal [], durations.reject { |name| none.match?(/#{Regexp.escape(name)}: 0s;/) }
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
