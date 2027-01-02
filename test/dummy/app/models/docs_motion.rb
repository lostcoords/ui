# The code and the sources of the motion guide. The CSS examples keep to the guide: the guide's test
# runs each through MotionCheck.
module DocsMotion
  SOURCES = {
    nng_duration: [ "NN/g, Animation duration", "https://www.nngroup.com/articles/animation-duration/" ],
    nng_limits: [ "NN/g, Response-time limits", "https://www.nngroup.com/articles/response-times-3-important-limits/" ],
    rail: [ "web.dev, RAIL", "https://web.dev/articles/rail" ],
    inp: [ "web.dev, Optimize INP", "https://web.dev/articles/optimize-inp" ],
    material: [ "Material motion tokens", "https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md" ],
    emil_none: [ "Emil Kowalski, You don't need animations", "https://emilkowal.ski/ui/you-dont-need-animations" ],
    emil_tips: [ "Emil Kowalski, 7 practical animation tips", "https://emilkowal.ski/ui/7-practical-animation-tips" ],
    easing: [ "Emil Kowalski, The easing blueprint", "https://animations.dev/learn/animation-theory/the-easing-blueprint" ],
    rauno: [ "Rauno Freiberg, Interaction design", "https://rauno.me/craft/interaction-design" ],
    vercel: [ "Vercel Web Interface Guidelines", "https://github.com/vercel-labs/web-interface-guidelines/blob/main/command.md" ],
    animations: [ "web.dev, Animations guide", "https://web.dev/articles/animations-guide" ],
    reduced: [ "web.dev, prefers-reduced-motion", "https://web.dev/articles/prefers-reduced-motion" ],
    height_auto: [ "Chrome, Animating to height auto", "https://developer.chrome.com/docs/css-ui/animate-to-height-auto" ],
    wcag: [ "WCAG 2.2, 2.3.3 Animation from interactions", "https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html" ],
    apple: [ "Apple, Animate with springs (WWDC23)", "https://developer.apple.com/videos/play/wwdc2023/10158/" ]
  }.freeze

  HOVER = <<~CSS.strip.freeze
    /* The duration sits on the base state; hover and press are instant in and fade out, as the kit's rows do. */
    .row {
      transition: background-color var(--lc-duration-hover-out) var(--lc-ease-standard);
    }
    .row:hover,
    .row:active {
      background-color: var(--lc-row-hover-bg);
      transition-duration: 0s;
    }
  CSS

  HOVER_TAILWIND = <<~ERB.strip.freeze
    <%# transition-colors on the element, hover:duration-0 beside the fill. %>
    <a class="transition-colors duration-(--lc-duration-hover-out) hover:bg-muted hover:duration-0 active:duration-0">…</a>
  ERB

  ENTER = <<~CSS.strip.freeze
    /* An enter decelerates; an exit accelerates and is shorter. Movement only where it is allowed. */
    @keyframes rise {
      from { opacity: 0; translate: 0 0.5rem; }
    }

    @media (prefers-reduced-motion: no-preference) {
      .toast[data-entering] {
        animation: rise var(--lc-duration-enter-sm) var(--lc-ease-decelerate);
      }
      .toast[data-leaving] {
        transition: opacity var(--lc-duration-exit-sm) var(--lc-ease-accelerate);
        opacity: 0;
      }
    }
  CSS

  HEIGHT = <<~CSS.strip.freeze
    /* One row opens to its content: interpolate-size reaches Chromium only (129 and later), and
       elsewhere the row opens at once. */
    @supports (interpolate-size: allow-keywords) {
      .row-detail {
        interpolate-size: allow-keywords;
        height: 0;
      }
      @media (prefers-reduced-motion: no-preference) {
        .row-detail:where(html:not([data-motion="none"], [data-motion="reduced"]) *) {
          transition: height var(--lc-duration-row) var(--lc-ease-standard);
        }
      }
      .row-detail[open] { height: auto; }
    }
  CSS

  CHECK = <<~RUBY.strip.freeze
    # test/ui/motion_test.rb
    require "lostcoords/ui/test/motion_assertions"

    class UiMotionTest < ActiveSupport::TestCase
      include Lostcoords::Ui::Test::MotionAssertions

      test("the motion keeps to the guide") { assert_lc_motion(root: Rails.root) }
    end

    # config/application.rb, for a finding that has a reason to stay:
    config.lostcoords_ui.allow = {
      "motion:reduced_motion:.progress-bar" => "its width is the information"
    }
  RUBY

  def self.css = [ HOVER, ENTER, HEIGHT ]

  TS_CHECK = <<~TS.strip.freeze
    // lc-check.config.ts
    export default {
      stylesheet: "public/assets/app.css",
      allow: { "motion:reduced_motion:.progress-bar": "its width is the information" },
    }
  TS
end
