# Later

- An eject generator that copies a component's helper, CSS and controller into the app.
- A stronger input edge, as an option, if the 1.3:1 field fill proves too faint.

## wariwari's asks #25-#37 (WARI-83, filed against 0.23.0, triaged December 12)

Checked against v0.23.0 and against 0.24's main; lines are main's. wariwari quoted lines of the
installed gem, whose comments are stripped. #31 to #33 are confirmed by reading the code, not yet in
a browser. None waits on 0.24: they go into 0.24.x and 0.25, after the apps adopt 0.24.

### Bugs: moved into 0.24 (David, December 12)

#33 (B3c), and #32, #31, #28's anchoring and #35 (B13, plans/0.24.md), with their evidence there. The
race half of #28 is a docs line in B10.

### Features, for 0.25

- **#27** A frame-missing visit (`requests.js:450-452`) fires nothing: fire a cancelable
  `lc-request:failed { kind: "page" }` on the frame, with the visit as its default action. wariwari's
  analytics repeat the condition (`posthog.js:311-327`).
- **#34** `lc_reorder`: `variant: :plain` (no list group, rows not wrapped in a padded list row,
  `reorder_helper.rb:76`, :90) and `form_attributes:` for the `url:` form (:80). wariwari skipped it
  because rows grew from 52 to 76 px (/tmp/wari-final/item3-lc-reorder.patch).
- **#36** Work budgets count only `document.getAnimations()` as animating (`work_assertions.rb:195-202`,
  `.mjs:189`, :220): an `animating:` selector for a Lottie or canvas loop. wariwari budgets its landing
  with motion reduced.
- **#25** `icon_only: :narrow` hides the copy button's label below `sm` on every phone
  (`copy-button.css:67-70`): take 0.24's breakpoint form (`until:`). Low value: wariwari's 22rem isn't a
  kit breakpoint.
- **Docs:** Save once (`home/requests.html.erb:83-85`) says to compare form fields, not raw bodies:
  the Idempotency-Key's signature drops the CSRF token and compares files by name, size and date
  (`requests.js:264-292`) (#30). An example of `lc-copy:before-share` cancelling and downloading a file
  where sharing fails (`copy.js:8-14`, :66-68) (#29).
- **Measure #37 first.** `lc_nav`'s `reveal()` reads layout on connect (`lc_nav_controller.js:33`,
  :68-76), unchanged since 0.21 and read on connect in 0.18 too; the first read after a Turbo render
  pays for that render's restyle (`performance.spec.js:1095-1135`). In wariwari at 390 px, wrap
  `page.go_back` in `assert_lc_work` and count whole-page restyles (expect 1), then compare Back with
  `reveal` skipped, interleaved, by counts not one profile. Change it only if a second layout shows.

### Not to do

- **#26** Per-state names for the theme toggle: WAI-ARIA's toggle button keeps one name and says the
  state through `aria-pressed`; a name that changes with it is read twice. wariwari keeps "Dark".
- **#29** A download fallback inside the kit (the `before-share` hook covers it), and publishing
  `data-lc-copy-share`/`-value`: wiring the helper writes, not API (rules 1 and 4).

## Options the kit's own examples needed (B8, December 12)

B8 dropped these overrides from the docs examples; each is a small option for 0.25 if an app asks:

- A switch input without its own label, for a row that is the label (`_list_group` writes `lc-switch`
  by hand, allowed with a reason).
- An anchor target for a plain section, without `lc_section` (`lc-anchor-target` is `lc_heading`'s).
- Equal-width tabs for `lc_nav_list indicator: :underline` (`[&_li]:flex-1` dropped).
- A skeleton height option or `--lc-skeleton-*` variable.
- `--lc-button-radius` (the code block's expand button sits in a padded wrapper instead).
