# Later

- An eject generator that copies a component's helper, CSS and controller into the app.
- A stronger input edge, as an option, if the 1.3:1 field fill proves too faint.

## wariwari's asks #25-#37 (WARI-83, filed against 0.23.0, triaged December 12)

Checked against v0.23.0 and against 0.24's main; lines are main's. wariwari quoted lines of the
installed gem, whose comments are stripped. #31 to #33 are confirmed by reading the code, not yet in
a browser. None waits on 0.24: they go into 0.24.x and 0.25, after the apps adopt 0.24.

### Bugs, for 0.24.x

- **#33** `Parts::Sheet#close` (`parts.rb:60-62`) renders a ✕ without `data-lc-dialog-close`, so it
  closes nothing; `lc_dialog` passes the attribute itself (`dialog_helper.rb:90`), which hid it.
  wariwari's `lc-sheet#close` (`groups/_transaction_modal_header.html.erb:31`) stops working on 0.24,
  where B1 removed it. Fix: `lc_dialog_close: ""` in `Sheet#close`'s defaults.
- **#32** A dialog `close()` has already shut stays on top of the dismiss stack until its `close`
  event (about 25 ms), and an Escape then is lost: `topEntry` skips only `[data-closing]`
  (`dismiss_stack.js:74-77`, :132-134). Fix: an entry is leaving when `data-closing` or a modal that is
  no longer `.open`. wariwari waits it out in `test/system/transaction_form_test.rb:443-450`.
- **#31** `warn_unsaved` asks "leave this page?" before a `turbo_stream.refresh`, which keeps the
  form: the refresh is a `replace` visit whose `turbo:before-visit` carries only the URL
  (`unsaved.js:238-246`), and Leave then turns it into a full visit (:244). Fix: don't ask for a visit
  to the same URL on a page that morphs on refresh. wariwari: `transaction_form_controller.js:737-746`.
- **#28** (anchoring) A context dialog that arrives in a modal frame opens unanchored: `arriveDialog`
  (`modal_frame.js:26`) calls `openDialog` without an anchor and `dialog.js:26` clears it. Fix: anchor
  it beside the link that loaded the frame, by the rule of `dialog_openers.js:51-59`. wariwari:
  `member_merge_controller.js:43-60`. The race half of #28 is no kit bug: `registerDialog` lets a late
  caller replace the close (`dialog.js:111-115`); the docs should say to call it in `connect` when
  `dialog.open`, otherwise on `lc-dialog:open`.
- **#35** (the check) The work budgets' hide-and-show probe toggles `main > *`
  (`work_assertions.rb:166-175`, `work_budget.mjs:142`) and every probe shares one `new_node` budget
  (:50, :112), so the probe measures that subtree. Fix: subtract the toggled node's own elements or
  probe a leaf. wariwari: `test/system/work_budget_test.rb:10-21`.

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
