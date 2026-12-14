# Checking phone sheets

Start with the behavior that changed. None of these checks needs an iOS simulator.

- For keyboard detection or field placement, run `bin/test test/unit/keyboard.test.js`.
  This includes generated combinations of viewport height, pan, field and label sizes.
  The same field must end up clear whether the browser sends one resize or many.
- For an interaction, run one benchmark in Playwright, for example
  `bin/browser-test sheet_keyboard.spec.js --project=webkit -g 'B4 panned'`.
  With a current docs export, `SKIP_BUILD=1` reuses it. With a running development
  preview, point `BASE_URL` at it and use `SKIP_BUILD=1`.
- For drag and scroll, use `sheet_handoff.spec.js` and `sheet_drag.spec.js`. The latter
  uses Chromium's touch input. For the shared frame and header alignment, use
  `sheet.spec.js -g 'phone sheets share'`. The normal browser suite includes all of these.

## What must hold

| Case | Observable behavior |
| --- | --- |
| B1 | Focusing a visible field keeps the full sheet and its content still. |
| B2 | A covered field scrolls clear in one direction. Header actions stay reachable. |
| B3 | A half sheet rises once. Returning to half or saving while typing has one continuous exit. |
| B4 | A short form meets the keyboard within 2px and returns without overshoot. |
| B5 | Arrow navigation keeps each field and label visible in both directions. |
| B6 | A tall text area scrolls just far enough to reveal the tapped line. |
| B7 | Keyboard dismissal preserves the full sheet's position and scroll. |
| B8 | Width stays constant throughout every visible frame. |
| B9 | Composition and confirmation keep focus, scroll and the form intact. A deliberate tap switches fields. |

The snap sheet also expands on focus and returns to the chosen height. Assert geometry,
focus and direction of motion. A different frame rate or a different animation curve can
satisfy the same checks.

The replay steps the browser's sheet animations in 1/60 s increments. Native form
scrolling runs in real time. Even if a worker misses a paint, it stops at the next
recorded event so it can't skip a field switch or the middle of a slide.
This measures the path of the animation. Use the live interaction tests for real
timer delays and a phone to judge how smooth a browser actually draws it.

## When a real device adds information

Use a phone for a new browser behavior, native keyboard interaction or visible motion
the DOM measurements miss. Open `/fixtures/sheets` on the development preview, choose
one scenario and tap Start. Close the sheet, then tap Worked or Saw a bug. Enable motion
markers for a screen recording only when the reported boxes and visible motion disagree.

The raw samples stay in `test/dummy/tmp/traces/`. Inspect the event sequence first.
A successful rating alone cannot tell whether the keyboard opened or conversion ran.
Run `node test/browser/sheet_trace.js <file>` to extract viewport and input events.
Add `--submit` for a Save interaction. Keep only the smallest sequence that exposes
a new failure in `sheet_keyboard_traces.json`. Preserve the timing around the failure.
Never use the captured sheet positions as replay inputs. The browser under test
must produce those positions itself.
