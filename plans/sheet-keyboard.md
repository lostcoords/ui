# Sheets over the on-screen keyboard (LCUI-94): hand-off

A phone sheet with text fields must behave like Silk's (silkhq.com) when the on-screen keyboard rises
and leaves, in Brave and Safari on David's iPhone. Two rounds of fixes have failed his phone test.
This file is everything the next owner needs. It is deleted when the work lands, as the release
plans are.

## The goal

David's words: Silk is "PERFECT" and is the 1:1 reference. His recording of Silk's "Edit Product"
sheet, in Brave on his iPhone (`tmp/lead/sheet-keyboard/2026-12-14-1114-silk-brave-edit-product.mp4`),
shows the model:

- The sheet's frame never moves. Its header stays pinned at the top while the keyboard rises, while
  typing, when switching to the number pad, and when the keyboard leaves.
- The keyboard comes up over the sheet's lower part. Nothing lifts, shrinks or twitches.
- A tapped field already above the keyboard: nothing moves.
- A tapped field the keyboard would cover: the content alone scrolls, once and smoothly, until the
  field sits just above the keyboard.
- Keyboard leaving: nothing jumps, and the content keeps its scroll position.

Decided with David on top of that:

- A half (medium) sheet whose text field takes focus goes to full first, in one move, then behaves
  as above. The docs say a form goes in a full sheet; a half sheet is for buttons, lists and choices.
- A short sheet sized to its content (the Short form) may ride up onto the keyboard, in one move.
- Silk is matched by observation only. Its licence (silkhq.com/terms §5.1) forbids using it or its
  proprietary information to build a competing product: never install `@silk-hq/components`, never
  fetch, read or deobfuscate its JavaScript or CSS.
- No browser floor raise unless a feature needs it (Silk supports Safari 16.1+, Chrome 108+, Firefox
  107+, below the kit's Safari 17.5, Chrome 122, Firefox 130).

## The benchmark

The work is done when every check below passes on David's iPhone (iOS 26) in Brave and in Safari,
measured by the trace tool (next section), and David signs it off side by side with Silk.

| # | Scenario (fixtures/sheets) | Pass |
|---|---|---|
| B1 | Full sheet, tap a field above where the keyboard will be | The sheet's on-screen top (`rect.top`, corrected for `visualViewport.offsetTop`) is constant within 1px in every frame from the tap until 300ms after the keyboard settles. The content's `scrollTop` does not change. |
| B2 | Full sheet, tap a field the keyboard will cover | The on-screen top is constant within 1px. The content's `scrollTop` changes in one direction only and ends with the field's bottom at least 12px above the keyboard's top. A sticky footer sits on the keyboard. |
| B3 | Half sheet (Half and full), tap Title, then the tall Note | One move to full with at most one direction change, no frame where the sheet's content shows a gap, then B1 or B2. |
| B4 | Short form, tap the field, then dismiss the keyboard | One move up, ending with the sheet's bottom on the keyboard's top within 2px; one move down when the keyboard leaves. No frame above the final position. |
| B5 | Long form, the keyboard's ˅ ˄ arrows | Walks all eight fields and back; each focused field is fully visible with its label; B1 or B2 holds at every step. |
| B6 | Half and full, tap low in the tall Note box | The tapped line stays in view; the content scrolls no more than that takes. |
| B7 | Any sheet, dismiss the keyboard | Full sheet: on-screen top constant. Short sheet: one move. Content keeps its scroll. |
| B8 | Every scenario | The sheet's width is constant in every frame. |
| B9 | Long form, Japanese keyboard (Kana, Romaji), compose and confirm with 確定 | Nothing moves while composing; never submits or closes. |

Each check is also a browser spec: a trace recorded on the phone is replayed in Playwright (the
`visualViewport` and `innerHeight` sequence it recorded, with its timing) and the spec asserts the
same pass condition. `test/browser/sheet_keyboard.spec.js` already stubs `visualViewport` (`raise`);
it needs real sequences, not the two-value guesses it has.

## The data: what there is, and what is missing

There are only screen recordings so far, and they are not enough: a recording shows that the
sheet moved, not why. Three attempts have guessed at Brave's event order from 4fps contact sheets.

Have:

- `tmp/lead/sheet-keyboard/`: David's recordings (60fps, 1320x2868):
  - `2026-12-14-1112-x3-brave-half-and-full.mp4`: X3's build in Brave. Tapping Title: the sheet
    jumps to the top of the screen, drops about 90pt, then settles; tapping the Note box: the sheet
    sinks with the box and footer under the keyboard for over a second.
  - `2026-12-14-1145-silk-model-brave-all.mp4`: the lead's Silk-model build in Brave, every
    scenario. Short form: the sheet jumps above its final place, then settles. Half and full: one
    frame shows the sheet at full with a large empty area before the keyboard is up. Long form:
    roughly stable.
  - `2026-12-14-1114-silk-brave-edit-product.mp4`: Silk, the target.
  - `2026-12-13-2130-v024-compact-dialog.mp4`: the 0.24 preview, for history only.
- `tmp/lead/x3/`: X3's Simulator screenshots, recordings and `edge.py` (reads a sheet's top edge
  per frame from a video).
- `tmp/lead/s2/research.md`, `research-libs.md`: how Vaul, react-modal-sheet, Ionic, React Aria,
  Base UI and pure-web-bottom-sheet handle the keyboard, and the WebKit facts (the visual viewport
  shrinks and pans, the layout viewport and `dvh` do not; `focus({preventScroll})` is unreliable on
  iOS; React Aria's `translateY(-2000px)` focus trick to stop Safari's pan).

Missing, or to gather first:

1. **Traces from the phone.** The tool is built (`test/dummy/app/views/fixtures/_trace.html.erb`,
   `FixturesController#trace`): `fixtures/sheets?trace` shows a panel (Clear, Send). Every frame it
   records `visualViewport` (height, width, offsetTop, pageTop, scale), `innerHeight`, `scrollY`,
   the open sheet's box, `scrollTop`, `data-keyboard`, inline style, computed `translate` and
   `transform` and running animations, and the focused element's box; and every touch, focus,
   composition, submit, `visualViewport` and window resize and scroll, and `open`/`data-keyboard`
   change. Send posts it as JSON to `tmp/traces/<UTC time>-<label>.json` in the checkout the
   preview runs (`../lostcoords-ui-x3-sheets/test/dummy/tmp/traces/`). David: open the link with
   `?trace`, Clear, do one scenario, close the sheet, Send, name it like `B1-brave`. One per
   scenario per browser. Replaying a trace in Playwright is still to build.
2. **Brave cannot be run here.** It is App Store only, so not in the iOS Simulator. The Simulator
   has Safari on iOS 18.2 and 26.5 (`xcrun simctl`). Brave's behaviour comes from the phone's
   traces, and the specs replay them.
3. **Safari Web Inspector** (optional): with the iPhone on a cable and Web Inspector on, Safari on
   the Mac shows the phone's console and timeline for Safari pages. Brave may not allow inspection.
   Ask David only if the trace is not enough.
4. **More Silk references**, from David, in Brave, one recording each: a half (detented) sheet with
   a text field; a short sheet with one field; the keyboard arrows walking several fields; a tall
   textarea tapped mid-way; closing a sheet with the keyboard up. Silk's demos are at silkhq.com;
   pick the closest to each fixture. Measuring Silk's page with the trace tool (a bookmarklet that
   reads element rects, no code read) is David's call: the licence's evaluation clause allows
   benchmarks, but ask him first.

## What has been tried

- **0.26.0 (S2):** the sheet lifted by the keyboard's covered height (CSS `translate`) and was held
  to the height the keyboard leaves. Twitches on the phone.
- **X3, workspace `../lostcoords-ui-x3-sheets`, commit versions up to `b4d18539` (11:28):** one Web
  Animations "carry" of the top edge, timed to Safari's pan (250ms ease-in-out, started 32ms in),
  place and height set at once. Simulator dip went from 110pt to 15–35pt. On Brave: three-step
  jumps (recording 1112). Also good and worth keeping: the scroll-to-drag hand-off, the tall-field
  line rule in `field_reveal.js` (`scrollClear`'s `line`), Safari's arrows walking every field
  (`handOn` centres the next field), and the label coming clear of the sticky header.
- **The lead, the same workspace, `0a0e1cbd` (11:34, the live commit):** the Silk model.
  - A large sheet gets `data-keyboard="cover"`: no lift, `padding-block-end` equal to the covered
    height so the last field can scroll clear, and a sticky footer at `inset-block-end` equal to it.
  - A short sheet gets `data-keyboard="lift"`: `translate` up by the covered height, with one 250ms
    Web Animation from the old place.
  - On `focusin` of a text field, React Aria's trick: the field is moved `translateY(-2000px)` for
    one frame so Safari has nothing to pan to.
  - In Brave (recording 1145) the short sheet still overshoots, and the half sheet shows an empty
    frame. 17 of the 32 `sheet_keyboard` specs fail because they still assert the old lift; they
    were not rewritten.

Hypotheses not yet checked (the trace settles each):

- Safari or Brave still pans: the `focusin` trick comes too late for a tap. React Aria's older
  version prevents the `touchend` on an unfocused field and focuses it itself.
- Brave's bottom toolbar folds away as the keyboard rises, so `innerHeight` and `100dvh` change
  during the rise: the sheet's `max-block-size` (on `100dvh`) and its `fixed` bottom move with it.
  Holding the height in pixels taken at open, or `lvh`, would not move.
- `place` runs `fit()` on every `visualViewport` event and re-measures the detents in a room that is
  still changing.
- The half sheet's move to full (`focused` → `lift` → `choose`) runs while the keyboard is already
  rising, so two moves overlap.

## Where the code is

- `packages/ui/js/controllers/lc_sheet_controller.js`: `present`, `keyboardChanged`, `place`,
  `fit`, `focused` (half to full, `holdScreen`), `handOn`, `reveal`, `measureDetents`
  ("over the keyboard a sheet that can be large is").
- `packages/ui/js/controllers/lc_snap_sheet_controller.js`: the café snap sheet.
- `packages/ui/js/helpers/keyboard.js` (`keyboardInset`, `watchKeyboard`), `field_reveal.js`
  (`scrollClear`, `visibleMiddle`), `drag.js` (`trackDrag`). `keyboard_open.js` is the dock's; it
  must keep working (LCUI-101).
- `packages/ui/css/components/sheet.css` (phone sheet, `data-keyboard`), `dialog.css` (the dialog
  footer as a sheet).
- `test/dummy/app/views/fixtures/sheets.html.erb`: the page David tests.
- Specs: `test/browser/sheet_keyboard.spec.js`, `sheet_drag.spec.js`, `sheet_handoff.spec.js`,
  `snap_sheet.spec.js`; `test/unit/keyboard.test.js`.

## How to work

- The workspace is `../lostcoords-ui-x3-sheets` (jj, one change `zqtvnvnx` on main). Rebase it onto
  main first: `jj rebase -r @ -o main`.
- Preview for David: in the workspace, `bin/rails tailwindcss:build` (the preview's watcher misses
  kit CSS), then `parcela down` and `parcela up --detach --tailscale`. It serves
  `https://mb.tail5c9dbf.ts.net:8444/fixtures/sheets` on the tailnet. `parcela restart` drops the
  tailnet share. Check the served controller and stylesheet carry the change before sending the link.
- Speed over coverage while iterating: run only the specs that prove the change (Chromium and
  WebKit), hand David the link with a five-line list of what to try, and leave the three-engine runs
  for the release.
- The kit's API stays. House rules hold (no transition of a layout property without an `exception:`
  comment saying why). `bin/size-budget` may be raised for the sheet with the reason in
  `test/size_budget.yml`.

## When it is done

Land on main with the specs rewritten to the benchmark, a CHANGELOG line, the docs line on half
sheets and forms, `vostro issue done LCUI-94`, and this file deleted. Then the Silk comparison of
drags and detents (LCUI-106) can start from the trace tool.
