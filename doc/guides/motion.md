# Motion

Motion is yours to design. Use any length, curve or effect the product calls for, from a quick fade to a long celebration. This guide gives the timings the kit's own controls use, as starting points, and the techniques that keep motion smooth and safe. `assert_lc_motion` checks only that movement stops for people who ask for less of it, and two mistakes that misfire.

## Answer at once

- **How the kit's controls answer**: Their hover and press fills are there at 0 ms and fade out over 100 to 150 ms (`--lc-duration-hover-out`), because a result feels immediate within 100 ms ([NN/g](https://www.nngroup.com/articles/response-times-3-important-limits/)). A control of your own can glow, lift, tilt or bloom at its own pace.
- **One surface per row**: Light a row made of several parts as one. Parts that fade separately show a seam half way through.
- **Feedback within 100 ms**: A press changes something on screen within 100 ms, even when the work takes longer ([RAIL](https://web.dev/articles/rail), [INP](https://web.dev/articles/optimize-inp)); the [Fast pages guide](https://ui.lostcoords.com/fast-pages#taps) shows how. A confirmation lands with the change it names, never before it.
- **Let people act through it**: A press, a key or a swipe works while something is still moving. Long motion suits a moment worth marking, such as an arrival, a reward or a change of place. For something done many times a day, make it short or let it be skipped ([Kowalski](https://emilkowal.ski/ui/you-dont-need-animations), [Freiberg](https://rauno.me/craft/interaction-design)).

```css
/* The duration sits on the base state; hover and press are instant in and fade out, as the kit's rows do. */
.row {
  transition: background-color var(--lc-duration-hover-out) var(--lc-ease-standard);
}
.row:hover,
.row:active {
  background-color: var(--lc-row-hover-bg);
  transition-duration: 0s;
}
```

```erb
<%# transition-colors on the element, hover:duration-0 beside the fill. %>
<a class="transition-colors duration-(--lc-duration-hover-out) hover:bg-muted hover:duration-0 active:duration-0">…</a>
```

## Timings to start from

Feedback: 100 ms`--lc-duration-feedback`. A checkbox or toggle takes about 100 ms ([NN/g](https://www.nngroup.com/articles/animation-duration/)). Small things: in 150 to 200 ms, out 100 to 150 ms`--lc-duration-enter-sm` (180) and `--lc-duration-exit-sm` (120). The sources give a range for all animation (100 to 500 ms), say that UI motion stays under 300 ms and that a 180 ms dropdown feels quicker than a 400 ms one ([NN/g](https://www.nngroup.com/articles/animation-duration/), [Kowalski](https://emilkowal.ski/ui/you-dont-need-animations)), and set Material's short steps at 100 to 200 ms ([Material](https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md)). The split into in and out is the kit's choice. List rows: add in 200 to 300 ms, remove in 150 to 300 ms`--lc-duration-row` (280). The content of a removed row lets go first, then the gap closes. The numbers are the kit's choice inside the same ranges. Dialogs: in 200 to 300 ms, out 150 to 200 ms`--lc-duration-modal-in` (250) and `--lc-duration-modal-out` (180). A big change such as a modal moving in takes 200 to 300 ms ([NN/g](https://www.nngroup.com/articles/animation-duration/)). Sheets: 350 to 500 ms`--lc-duration-sheet` (420) in, `--lc-duration-sheet-exit` (300) out. A sheet crosses the screen, and Material's medium and long steps run 350 to 600 ms ([Material](https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md)); Vaul's sheet takes 500 ms ([Kowalski](https://animations.dev/learn/animation-theory/the-easing-blueprint)). Page and view changes: 200 to 500 msA shared element can travel and grow into the next screen, such as a card becoming its page. Name it with `view-transition-name`. A plain fade takes 200 to 300 ms. Stories and rewards: as long as they hold attentionA landing page scene, a stamp coming down or a level going up can run for seconds. Put the information on screen at once and let the motion play around it. Exits are often faster than entersA popup may take 300 ms to appear and 200 to 250 to disappear ([NN/g](https://www.nngroup.com/articles/animation-duration/)). A highlight lingers 1.2 s`--lc-duration-highlight`: a colour wash on a row that just saved.

## Curves

- **Enter: decelerate**: `--lc-ease-decelerate`, `cubic-bezier(0.05, 0.7, 0.1, 1)`, or `--lc-ease-out-expo`. Ease-out is what you want most of the time ([NN/g](https://www.nngroup.com/articles/animation-duration/), [Kowalski](https://emilkowal.ski/ui/7-practical-animation-tips)). The curve is Material's emphasized decelerate ([Material](https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md)).
- **Exit: accelerate**: `--lc-ease-accelerate`, `cubic-bezier(0.3, 0, 0.8, 0.15)`, Material's emphasized accelerate. An element leaving may start slowly: it is on its way out.
- **A move on screen: standard**: `--lc-ease-standard`, `cubic-bezier(0.2, 0, 0, 1)`, Material's standard curve, for something that is already visible and moves or morphs ([Kowalski](https://animations.dev/learn/animation-theory/the-easing-blueprint)).
- **Sheets**: `--lc-ease-sheet`, `cubic-bezier(0.32, 0.72, 0, 1)`, the curve of Vaul's sheet ([Kowalski](https://animations.dev/learn/animation-theory/the-easing-blueprint)).
- **Overshoot**: `--lc-ease-spring-subtle`, `cubic-bezier(0.34, 1.56, 0.64, 1)`, pops an icon in. For a real spring, write its curve with `linear()` ([Apple](https://developer.apple.com/videos/play/wwdc2023/10158/)).
- **Ease-in and linear**: An enter with ease-in starts slowly, which suits something heavy or falling. Linear suits constant motion, such as a marquee, a progress bar or a drifting background ([Kowalski](https://animations.dev/learn/animation-theory/the-easing-blueprint)).

```css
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
```

## Keep it smooth

- **Transitions for what people can interrupt**: A transition retargets from where it is; a keyframe animation restarts. Use transitions for gestures and toggles ([Freiberg](https://rauno.me/craft/interaction-design), [Vercel](https://github.com/vercel-labs/web-interface-guidelines/blob/main/command.md), [Apple](https://developer.apple.com/videos/play/wwdc2023/10158/)), and keyframes for a sequence that plays through.
- **A held element survives coming back**: A row that closes through a morph, held until the animation ends, must stay if the server brings it back mid-close (Undo). A handler on `animationcancel` that removes the row has removed the restored one.
- **Prefer transform, opacity, filter and clip-path**: They don't lay the page out. In web.dev's test, animating `top` and `left` dropped about half the frames, against about 1% for `transform` ([web.dev](https://web.dev/articles/animations-guide), [Vercel](https://github.com/vercel-labs/web-interface-guidelines/blob/main/command.md)). Check a large blur or filter on a mid-range phone.
- **Height only for a single row, from a measured value**: Animate `height` from a measured height in a custom property, or with `interpolate-size: allow-keywords` inside `@supports`. Never animate `max-height` to a guessed cap: it runs at the cap's speed and the end of the animation is dead time. `interpolate-size` is in Chromium 129 and later; elsewhere there is no transition ([Chrome](https://developer.chrome.com/docs/css-ui/animate-to-height-auto)).
- **will-change for a known problem**: `will-change` is for a problem you have measured, and is removed when the change stops ([web.dev](https://web.dev/articles/animations-guide)). List the properties you animate instead of writing `transition: all` ([Vercel](https://github.com/vercel-labs/web-interface-guidelines/blob/main/command.md)).

```css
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
```

Check: `guessed_cap` fails a transition of `max-height`.

## Reduced motion

- **Drop the movement, keep the fades**: Remove translate, scale, rotate, blur and height; keep colour and opacity fades of 100 ms or less. WCAG 2.3.3 counts a change of position or size as motion and excludes colour and opacity ([WCAG 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html), level AAA), and web.dev asks for "all non-essential movement" removed ([web.dev](https://web.dev/articles/prefers-reduced-motion)).
- **Put the movement in no-preference**: Write the animation inside `@media (prefers-reduced-motion: no-preference)` (`motion-safe:` in Tailwind), or add a rule that sets `animation: none` under `reduce` (`motion-reduce:`). A spinner keeps turning: a still one reads as a page that hung.
- **Write no global reset**: Don't set `animation-duration: 1ms !important` on `*` in your own CSS. web.dev offers it as a bonus for a visitor's own stylesheet, and says it can't stop an animation started with the Web Animations API. It also can't tell a spinner, which must keep turning, from a slide. (It does leave `animationend` firing; `animation: none !important` is the one that breaks code waiting for it.)
- **The app's own setting**: `<html data-motion="reduced">` and `data-motion="none"` work as the [Theming guide](https://ui.lostcoords.com/theming#motion) says; `reduced` sets the durations that move or fade to `--lc-duration-feedback` and `none` sets every duration token to `0s`, so what a token times happens at once. Time motion with a token, or multiply one (`calc(var(--lc-duration-row) * 4)`), when your app offers this setting. The device's own reduced-motion setting is the same as `reduced`.

`reduced_motion` flags moving keyframes and named transitions of position or size with a known positive duration when the stylesheet lacks a guard. Wrap the movement in `motion-safe` or use `motion-reduce` to set `transition: none` or `transition-property: opacity`. Test both settings in a browser when scripts or the cascade decide what moves. `forced_duration` fails a `1ms !important` reset.

## The tokens

One set, published as `--lc-*` variables, which an app overrides on `:root` or on a container, and `data-motion="none"` sets to `0s`. Use them in your own CSS (`transition: opacity var(--lc-duration-hover-out) var(--lc-ease-standard)`) and in Tailwind (`duration-(--lc-duration-row)`, `ease-(--lc-ease-decelerate)`).

|  |
|  |

## Check it

Rails:

`assert_lc_motion` builds your stylesheet as `assert_lc_stylesheet` does and fails with one line per finding: the rule, what it costs and the fix, and the key to allow it. An allowed entry needs its reason, and an entry that no finding needs any more is a finding itself. The kit's own layers are left out. `bin/rails lostcoords_ui:check_motion` runs the same check. A finding's kind is one of `reduced_motion`, `forced_duration` and `guessed_cap`; the key is the kind, a colon and the selector as the built stylesheet writes it (`"reduced_motion:.progress-bar"`), as `assert_lc_views` keys a finding by its rule. `assert_lc_views` adds `morph_without_id`: a row marked `data-motion` with no `id`, which a morph can't tell from the next row.

```ruby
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
```

TypeScript:

`bunx lc-check` runs the same check on the stylesheet you name in `lc-check.config.ts`. A finding has the same kind and the same `allow` key, `motion:kind:selector`, and an allowed entry needs its reason.

```tsx
// lc-check.config.ts
export default {
  stylesheet: "public/assets/app.css",
  allow: { "motion:reduced_motion:.progress-bar": "its width is the information" },
}
```

## Sources

Read for this guide in December 2026. Where the kit's number is not in a source it says so; the rest is as the page says.

- [NN/g, Animation duration](https://www.nngroup.com/articles/animation-duration/)
- [NN/g, Response-time limits](https://www.nngroup.com/articles/response-times-3-important-limits/)
- [web.dev, RAIL](https://web.dev/articles/rail)
- [web.dev, Optimize INP](https://web.dev/articles/optimize-inp)
- [Material motion tokens](https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md)
- [Emil Kowalski, You don't need animations](https://emilkowal.ski/ui/you-dont-need-animations)
- [Emil Kowalski, 7 practical animation tips](https://emilkowal.ski/ui/7-practical-animation-tips)
- [Emil Kowalski, The easing blueprint](https://animations.dev/learn/animation-theory/the-easing-blueprint)
- [Rauno Freiberg, Interaction design](https://rauno.me/craft/interaction-design)
- [Vercel Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines/blob/main/command.md)
- [web.dev, Animations guide](https://web.dev/articles/animations-guide)
- [web.dev, prefers-reduced-motion](https://web.dev/articles/prefers-reduced-motion)
- [Chrome, Animating to height auto](https://developer.chrome.com/docs/css-ui/animate-to-height-auto)
- [WCAG 2.2, 2.3.3 Animation from interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)
- [Apple, Animate with springs (WWDC23)](https://developer.apple.com/videos/play/wwdc2023/10158/)

Online: https://ui.lostcoords.com/motion
