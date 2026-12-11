# Changelog

Every release, newest first. A breaking change is listed with its migration.

## 0.23.0

What sagyocafe, wariwari and shirabe asked for when they moved to 0.22.0: about 80 requests and 25
bugs from their reviews, in one release. Each app can now delete code it wrote by hand: the
avatar editor, the modal frame, the theme script, the snap sheet, polling with backoff, the selector
scanner. Nothing 0.22.0 published is removed.

### Upgrade

- **View transitions run only when something is named.** `lc_view_transition_meta_tag` used to
  cross-fade every visit; now a visit with no `data-lc-transition-name` element on screen has no
  transition (a transition held `turbo:load` back, about 4 s a visit in shirabe's WebKit tests). To
  keep a cross-fade on every visit, pass `crossfade: true`.
- **Turbo form submissions send an `Idempotency-Key` header** (every method but GET). A server that
  ignores it sees no difference; see "Save once" in the Requests guide to use it.
  `data-lc-idempotency="false"` on a form sends none.
- **`motion-safe:` and `motion-reduce:` also follow `html[data-motion="reduced"|"none"]`**, besides
  the device's setting. An app that already sets `data-motion` for its own CSS now drives the kit's
  motion with it.
- **`reportRequestFailure(element, { kind, status, url, retry })`** is the public way to report an
  app's own failed request. `showRequestToast` still works but isn't in the contract.
- **`lc_confirm_dialog` loads the dialog and sheet code when a confirm first opens**, not on every
  page. Nothing to change.
- **The gem's JavaScript has no comments.** Read the source on GitHub for them.
- **Two speedups are opt-in, because they change the markup an app's own code may find:**
  - `config.lostcoords_ui.delegated_panels = true` runs every `lc_menu`, `lc_popover`,
    `lc_split_button` and dock menu from one set of document listeners, with no Stimulus controller
    each. Before turning it on, move `getControllerForElementAndIdentifier(host, "lc-menu")` (or
    `"lc-popover"`) and anything waiting for those controllers to `panelFor(element)` from
    `lostcoords/ui/helpers/panels`, which works with the setting off too; or keep the controller on one
    host with `wrapper_attributes: { data: { controller: "lc-menu" } }`.
  - `lazy: true` on `lc_search` and `lc_emoji_picker` starts their controllers on first use (14 KB
    gzipped less at load on the docs' emoji page). Leave it off where an outlet or a selector reaches
    the controller at load.
- **A skeleton outside a card is slightly darker:** it takes `--lc-field-fill`, so it shows in a dialog
  or sheet whose fill is `--muted`.

### Dialogs, sheets and requests

- **Modal frames.** `lc_modal_frame` is the layout's frame for dialogs a link loads over any page. It
  starts loading as the link is pressed and keeps Turbo's hover prefetch, with its cached failures,
  off those links. A dialog that arrives `open:` leaves only a frame it is all the contents of
  (`keep_in_frame:` keeps it there). It takes `page_url:` as the address on a visit of its own, so a
  save's refresh morphs. It plays its exit before a stream empties it, survives a refresh morph and
  hands focus back to the first step's opener. A form's own `registerDialog` close decides for Escape,
  the backdrop, a swipe and the ✕. `side: :start`/`:end` makes a dialog or sheet a full-height drawer.
- **A dialog playing its exit no longer holds the page** (Safari and Firefox keep it open in its
  closed pose until the exit ends). Hotkeys and `?` work at once; Escape, Back and the backdrop go to
  whatever is under it; toasts and polling don't treat it as the open modal. A dialog opened again as it
  leaves stays open: `?` right after closing the hotkeys list, `openDialog`, `showDialog`, `showModal()`
  on a sheet, a second confirm, a new photo picked as the crop closes.
- **Menus and popovers** (in either mode): a menu opened by keyboard focuses the first item that
  arrives after it opened, and an `lc_lazy_frame` in a menu sits on the menu's columns with item-shaped
  skeleton lines, so a menu can load its items as it first opens. `panelFor(element)` gives the menu or
  popover around an element, with `open()`, `close()`, `toggle()` and `isOpen`.
- **Requests.** A form or frame that left the page while its request ran still gets the failure
  toast, without Retry. A 429 with no page of the app's own says to wait. A frame answered without
  the frame visits that page (a sign-in redirect, a 404). A stream update of the toast region keeps
  the request toasts. After no answer or a 5xx, the form's next submission (Retry, or Save pressed
  again) goes under the same `Idempotency-Key` while nothing in it changed, so a server that honours
  the key saves a create once.
- **Changes a failure can't lose.** An autosubmit form sends the same change again after a save that
  failed (it counted as sent). Retry on an optimistic form puts back the change it took back and resends
  it under the same key; it used to resend the rolled-back values. An optimistic form also puts back
  text, number and range fields. `warn_unsaved` asks on Back and Forward too.
- A request toast leaves with the form or frame it would retry; `lc-request:failed` carries `form`; a
  failure the region reports leaves no unhandled "Failed to fetch" rejection; the request-toast template
  is 41% smaller.
- **Toasts.** A toast that arrives by a same-page refresh while the previous one fades out shows, is
  announced and runs its own clock; the morph reused the leaving toast and the new one went with it.
  `lc_toast undo_params:` sends parameters with the undo, and `available_at:` counts a wait of a
  minute or more as m:ss.
- **Snap sheet.** `lc_snap_sheet` builds the sheet with its handle and body, and its stylesheet ships
  in the kit. It is a sheet below `until: :sm`, `:md` or `:lg` (or at every width with `until: false`)
  and your own frame above, with `lc-as-sheet:` for your utilities while it is one. A `settle` action
  takes its rest from a param and, with a `from` param, moves only from those rests. Only a Tab into
  its body opens it. A refresh keeps the visitor's rest, and a visit starts the new sheet where the old
  one was. `helpers/snap_sheet` publishes `isDrawnAsSheet` and `restingHeight`, and `helpers/drag`
  publishes `trackDrag`, `rubberBand`, `nearest`, `project` and `pace`.

### Forms

- **Avatar upload.** `lc_avatar_upload` takes `trigger: :badge`, a camera badge on the avatar that
  opens a Change photo and Remove photo menu while there is a photo (`remove_confirm:` asks first), or
  `trigger: false` for your own trigger. Without a photo it shows `initials:` on `color:`, and a block
  can replace the avatar. Colour swatches fill it through `lc-avatar-upload#color`, and
  `initials_from:` makes the initials follow a name field, with `lc-avatar-upload:initials` for an
  app's own rule. `rotate: true` adds quarter turns and straightening, and the crop has zoom buttons.
  The input's `change` fires only once the crop is in it, so a form that saves on change saves the
  crop.
- **Autosubmit and unsaved changes.** `auto_submit: :change` saves a text field when it's left or on
  Enter, never half-typed, and `auto_submit: :connect` sends a form once as it arrives (not on Back). A
  `change` event from a custom control's hidden field submits and counts as an unsaved change, and
  `form.hidden_field track: true` or `data-lc-value` brings it back from a draft. `warn_unsaved:` asks
  before a dialog or sheet closes with changes (`lc-sheet:beforeclose`), and Discard puts the form
  back. A GET submit is no longer a save.
- **Form steps** (`lc_form_steps`, with `lc_stepper`) skip disabled steps and `skip_if:`, echo answers with `steps.echo`, dispatch
  `lc-form-steps:shown`/`:left`, honour `data-lc-step-enter`, and leave Safari's IME Enter alone.
- `lc-combobox:change` carries `option` and `data`.

### Theme, motion and view transitions

- `lc_theme_script` takes `default:`, `force:` (a page's own theme, kept and dropped across Turbo
  visits) and `dark_reader: true`. `lc_theme_switcher variant: :toggle` is one icon button,
  `aria-pressed` while dark, and `variant: :switch` a switch row in an `lc_menu`.
  `lc_theme_color_meta_tag` gives one `theme-color` that follows the page's background. A server can
  render `data-theme="system"` with no script.
- Images marked `data-lc-theme-asset` start loading on a pointer over a switcher and hold a switch
  until they decode, one second at most, so a lazy dark logo is never blank.
- View transitions name only elements wholly inside their scrollers, and
  `data-lc-transition-pressed-only` names only the pressed link. `html[data-motion]` drives
  `prefersReducedMotion()`, view transitions and the duration tokens too.

### Lists, search and navigation

- **Infinite scroll** takes an answer that is only the list, with stream actions, ends on an empty
  answer, and adds `start: :manual` and `page_param:`. A controller asks `lc_infinite_scroll_page?(id)`
  instead of matching the frame's name.
- **Polling** stops when an answer leaves out its `data-lc-poll` marker, backs off up to 16 times
  after failures, and follows a redirect to a visit.
- **Reorder** sends its order from a form of its own (`url:`), takes rows of your own
  (`list.handle`), and lays chips along a line (`orientation: :horizontal`), nested in another list's
  rows.
- **Table** offers every matching row (`select_all matching:`), sorts a column one way
  (`direction:`), and takes `scroll_attributes:`.
- **Tables** take group-title rows: a `<th scope="rowgroup" colspan>` row, with no rule under it.
- **Lazy frames:** the last skeleton line stops at 60% as intended, `error_attributes:` pads the
  failure row, and a lazy frame or infinite list whose request gets no answer leaves no unhandled
  rejection.
- **Search** shows results that arrive after it opens (they stayed hidden), keeps focus when an answer
  replaces the row in focus, opens as a dropdown with `anchored: true`, and with
  `history_items: :results` remembers the results opened.
- **Search no longer shows the word "false"** above its results when `history:` isn't given (0.22.0).
- **Table of contents** follows sections in any scroller with `root:`, follows links added later,
  moves focus to a pressed link's section, and marks a stuck sticky toc `data-lc-stuck`.
- **Carousel** takes `start:`, `dots: false` and `counter: true`, moves with the arrow keys, makes
  slides out of view inert, and opens at a slide from a thumbnail with `data-lc-carousel-show`.

### Small components and options

- **Copy button:** `block:`, `icon:`, `icon_only: :narrow` and files to share
  (`lc-copy:before-share`); `copied_status:` is what a screen reader hears; `keep_label: true` keeps the
  button as wide as its label in every state; where the browser refuses the clipboard, the text waits
  in a selected read-only field beside Retry.
- Icon buttons take `count:`, empty states `media:`, list groups `variant: :plain` and rows
  `link_attributes:`, toggle groups `layout: :grid`, collapsibles `indicator_position: :start`, menu
  options `shortcut:`, and progress bars and meters `hide_label:`. `lc_toggle_to` is a chip that
  submits. `lc_menu_trigger_attributes` and `lc_popover_trigger_attributes` let one panel serve many
  triggers.
- `lc_separator tone:`. A `button`, `input`, `select` or `textarea` with `lang` takes that language's
  font and Japanese tracking. The README says a card is a column, so a row of its content needs
  `flex-row`.

### Loading

- **The preload script no longer watches the page while it parses.** It reads the body's module list
  once, when parsing finishes. Its cost had grown with the page: 30 ms of script on a phone for 60
  emoji pickers, measured on a quiet machine. It is `data-turbo-eval="false"`, so a visit doesn't run it
  again under another page's nonce.
- **Preload options:** `after: :first_paint`, and `except:` and `resolve:` on
  `lc_controller_preload_tags`; `dynamic: true` follows `import()`.
- **Per-component CSS.** An app that renders only some components imports only their stylesheets:
  `config.lostcoords_ui.components = %i[lc_button lc_dialog …]`. The default, `:all`, is unchanged.
- Lazy frames and infinite scroll load their helper only where their markup is, and a module import a
  visit cancels is no longer reported as a page error.
- `delegateRequests` and `guardRootLanguage` are public, for apps that start the kit's behaviours
  themselves.
- `import "lostcoords/ui"` loads a feature when a script or a morph sets one of the attributes its
  markup is found by on an element already on the page, such as `data-lc-in-view-watch`, and
  `delegateInView` joins the published JavaScript API.

### Checks

- `assert_lc_stylesheet` and the rake task fail on an allowed selector that no rule uses any more, so
  an app's allowlist can only shrink.
- `StylesheetCheck.for_app` and `assert_lc_stylesheet` run without a Rails app, as in a plain Ruby
  `bin/house-rules`, and write nothing into the app.
- **Work budgets for an app's own pages:** `assert_lc_page_work` and `assert_lc_work` for Capybara with
  `capybara-playwright-driver`, and `assertPageWork` and `assertWork` in
  `lib/lostcoords/ui/test/work_budget.mjs` for Playwright. They count restyled elements and forced
  layouts from Chromium's trace, lay each forced layout at the app's door or the kit's, and name the
  script and the write that caused it.
- `bin/ci` reruns a failed browser test once, on the same commit in the same step, passes only if it
  passes then, and names each one that passed only the second time as flaky
  (`test/dummy/tmp/flaky/tests.tsv`, with its traces).
- The docs search builds its index on first use, in small chunks, so a docs page load has no long task.

## 0.22.0

Forms that check themselves on the server, requests that say when they fail, a page's modules in
one round trip, about thirty new components and behaviours, and a small core: `import
"lostcoords/ui"` is 14.8 KB gzipped, from 23.8 KB in 0.21.1, and loads each feature the first time
its markup is on the page. Every new interaction has a work budget in the performance spec, and four
new guides (Forms, Requests, Turbo, Testing your app) and a Browser support page explain them.

### Upgrade

- **The floor for Firefox rises from 121 to 128.** Tailwind v4, which every kit app is built with,
  supports Firefox 128 and later, and the kit's popovers and `@property` rules never worked before
  that. Safari stays at 17.5 and Chrome at 122. The floor is now data,
  `Lostcoords::Ui::BROWSERS` (`{ safari: 17.5, chrome: 122, firefox: 128, opera: 108, ie: false }`),
  published in `contract.json` and `api.json`: pass it to Rails with
  `allow_browser versions: Lostcoords::Ui::BROWSERS`. Rails' `:modern` also lets in Safari 17.2 to
  17.4, Chrome 120 and 121, Firefox 121 to 127 and Opera 106 and 107, which the kit doesn't support.
- **The kit pins its modules by name**, so a `pin` of yours for a kit module now wins, with its own
  `preload:` and `to:`; importmap-rails 2.2 laid every `pin_all_from` over it.
- **A system test that uses a lazily loaded feature waits for it**:
  `await page.evaluate(() => import("lostcoords/ui").then((ui) => ui.started()))`, or Capybara's
  `evaluate_async_script` with the same call. Tooltips, collapsibles, validation, unsaved changes,
  polling, theme, view transitions, autosubmit, optimistic forms, tag inputs, resend buttons, in-view
  marks, hotkeys and the confirm dialog load the first time their markup is on the page; a press on it
  while its module loads is held, not lost.
- **To load a page's modules at once**, replace `javascript_importmap_tags` with the four lines in the
  README's "Load a page's modules at once" (`lc_module_preload_tags` in the head,
  `lc_controller_preload_tags` at the end of the body). Optional: without them the page loads as
  before.
- `lc_theme_script` writes `data-theme="light"` rather than removing the attribute.
- **A focused button that sends a form is `aria-disabled` while it sends, not `disabled`**, so it keeps
  focus. A style of yours on `disabled:` for a sending button no longer shows: style it with
  `lc-pending:`, which matches both.
- Nothing is removed. `bin/contract-check` now holds every name 0.21.1 published, the JavaScript an
  app may import included.

### Requests and forms

- **Requests.** The link, form or frame whose Turbo request is in flight carries `data-lc-pending`,
  which `lc-pending:` styles. `lc_toast_region(requests: true)` answers a failed form, frame or visit
  (a 5xx or no answer) with one toast with Retry, keeps the screen and what was typed, says when the
  browser is offline, and dispatches a cancelable `lc-request:failed`. Kit frames that show their own
  failure (lazy frames, polled frames, combobox results) don't raise it too.
- **`lc_form_with auto_submit:`** sends a form through Turbo as it changes, one request at a time,
  keeping the focused field through the morph. **`optimistic:`** sets attributes as a form submits and
  puts them back, with a toast, if it fails.
- **Live validation.** `lc_form_with(validate: true)` checks a field on the server as a person leaves
  it (or as they type, `validate: :input`) and morphs in only that field, keeping its value, focus and
  caret; the action returns early with `lc_validating?(@record)`, errors show only for fields the
  person changed, a new error is said once politely, and the error summary drops what is fixed. Needs
  Turbo 8.0.18 or later.
- **Unsaved changes and drafts.** `warn_unsaved:` asks before a page with unsaved changes unloads or
  makes a Turbo visit; `draft:` brings the changes back after Back or a reload, never a password or a
  file. A combobox's choice and a tag input's tags count as changes and come back with their label
  and chips.
- **`lc_combobox`** suggests options as the person types, filtered in the browser from `choices:` (a
  native select without JavaScript) or loaded from `src:` into a Turbo frame the server answers with
  `lc_combobox_results` and `lc_combobox_option`: the ARIA combobox, Japanese IME aware, with
  `free_text:`, `multiple:` chips and `form.combobox`.
- **`lc_form_steps` and `lc_stepper`**: one fieldset at a time, each checked with the browser's
  validation before the next; without JavaScript it is one long form.
- **`lc_avatar_upload` and `form.avatar_upload`** crop a picked or dropped photo in the avatar's shape
  and upload the crop, through Active Storage's direct upload too.
- **`lc_tag_input`** (and `form.tag_input`) turns Enter, a comma or a pasted list into chips that each
  submit `name[]`, over a comma-separated field that works without JavaScript.
- **`lc_rating`** (and `form.rating`) chooses stars with native radios, or shows "4.5 out of 5".
- **Date inputs.** `lc_input`'s date and time fields take a `Date` or `Time`, mark a value outside
  `min:` and `max:`, show their focus ring in Safari, and `format: :long` writes the value out in the
  page's locale (2026年12月10日). `form.field` names its control once inside a `namespace:`.

### Loading, lists and tables

- **`lc_lazy_frame`** loads a turbo-frame as it reaches the screen behind skeleton lines, offers Try
  again when it fails, and links to its `src:` without JavaScript. **`lc_infinite_scroll`** adds each
  next page as the reader reaches the end, with a Load more link without JavaScript and Pagy's next
  page taken as it is; it reads the count out, keeps its pages through Back and a refresh (taking a
  refresh's new first page), and keeps keyboard focus on the page when a page loads under it.
- **Polling.** A turbo-frame with `data-lc-poll="15s"` reloads from one shared timer that waits while
  the tab is hidden, the browser is offline, a dialog is open or the person is typing in it.
- **`lc_pagination`** numbers a list's pages from a Pagy object or `page:` and `pages:`, with previous
  and next, gaps, `aria-current` and a short form in a narrow container.
- **Tables.** `lc_table` yields a builder: `table.sort` headers link to the page sorted by their
  column (`first: :desc` too), with `aria-sort` and an arrow; `table.select_all`, `table.select` and
  `table.actions` add row checkboxes, Shift-click ranges, Escape to clear and a sticky bar that
  announces the count and submits the selected ids. Selecting a row among 500 restyles only that row
  and the bar.
- **`lc_reorder`** puts a list in order by dragging a handle or from the keyboard, with
  announcements, and sends the order as hidden fields or a Turbo submit.
- **`lc_progress` and `lc_meter`** look the same in Chromium, WebKit and Firefox; a meter's fill
  follows `low:`, `high:` and `optimum:`.
- **`lc_carousel`** snaps through photos with previous, next and dots, and never moves on its own.

### Navigation, Turbo and the page

- **Theme.** `lc_theme_script` applies a stored light, dark or system choice before the first paint,
  and `lc_theme_switcher` (also `variant: :menu`) switches it with no transition running; the choice
  holds through Turbo visits and morphs, `lc-theme:change` lets the server save it, and a pair of
  `theme-color` metas follows it.
- **View transitions.** `lc_view_transition_meta_tag` and `data-lc-transition-name` move elements on
  screen into elements of the same name on the next page.
- **Dialogs and sheets** take `open:`, so one a Turbo frame delivers opens itself, closes cleanly and
  comes back from Back closed, in Safari too.
- **Hotkeys.** `data-lc-hotkey` presses a link or button from a key, a sequence or `Mod+k`, with
  `aria-keyshortcuts`, and `?` opens `lc_hotkeys_dialog`, which lists them by group.
- **`turbo_stream.lc_announce`** reads a stream update out to screen readers, and `lc_toast(undo:)`
  renders an Undo button that submits through Turbo and says undo is available.
- **Share, resend, recent searches and reveals.** `lc_copy_button share:` opens the share sheet and
  copies where there is none; `available_at:` on `lc_button`/`lc_button_to` counts a resend down;
  `lc_search history:` offers recent queries; `lc_reveal` and `data-lc-in-view-watch` mark what is on
  screen from one shared IntersectionObserver.
- **Small components.** `lc_kbd` shows ⌘ K on Apple platforms and Ctrl K elsewhere, `lc_separator`
  draws a line across or down with an optional label, and `lc_collapsible group:` makes an accordion
  from `<details name>`.
- **`<html lang>` and `dir`.** A Turbo visit, Back or page-refresh morph no longer rewrites them with
  the values they hold, which made Chrome restyle the whole page each time.

### Faster

- **Module preloads.** `lc_module_preload_tags` and `lc_controller_preload_tags` load a page's
  modules in one round trip, everything `application.js` imports and the controllers the page names,
  as data the kit's script reads, so they work under a per-request CSP nonce.
- **Sheets and docks.** A phone sheet opens and follows a resize without restyling every element in
  it, and a Turbo visit between pages with an `lc_dock` or a docked `lc_nav_list` leaves
  `html[data-lc-dock]` as it was; 0.21 removed it and set it again twice, restyling the whole page each
  time.
- **The table of contents** no longer lays the page out when something else changes it as a section
  crosses a line, such as an infinite list loading its next page.
- **Work budgets.** The performance spec now holds every 0.22 interaction and pages of 60 copies of
  each repeated component, which take no Stimulus controller per copy except carousels and comboboxes.

### For apps and the kit's own checks

- **Stylesheet check.** `assert_lc_stylesheet` (`require "lostcoords/ui/test/stylesheet_assertions"`)
  and `bin/rails lostcoords_ui:check_stylesheet` hold an app's built stylesheet to the kit's rules: a
  rule with no key, a `:has()` on the root that searches the page, and Tailwind's `group-has-*`,
  `peer-has-*` and `group-aria-busy-*`, each with its fix. A rule an app keeps carries its reason in
  `config.lostcoords_ui.stylesheet_allow`.
- **JavaScript API.** The modules and exports an app may import are in the contract (`javascript` in
  `/contract.json`, the README's JavaScript API section).
- **Deprecations.** An option can be `deprecated` and warn, naming the release that removes it,
  through `Rails.application.deprecators[:lostcoords_ui]`.
- **Accessibility tables.** Each interactive component's page has a Keyboard and ARIA table, declared
  on its module and published in `/api.json` as `accessibility`.
- **Kit gates:** `bin/contract-check` against each release's stored contract, `bin/size-budget` for
  the built CSS and JavaScript, `bin/host-check` to run the apps' tests against a checkout, house rules
  that ask a reason for animating a size and refuse scroll listeners, and work budgets in Chromium's
  trace for every component page.

## 0.21.1

0.21.0 was tagged but never published: its release stopped at these checks. This is the first
release with its changes, below, and needs no edit beyond them.

- **A closing overlay leaves on time when the browser draws no frames.** In Safari and Firefox a
  dialog, sheet, menu, popover or tooltip stays open in its closed pose while its exit plays, and it
  waited for frames to play that exit. While the browser drew none (a page it isn't showing, or
  WebKit on Linux, which at times draws none for seconds), the overlay stayed open over the page,
  with `closeDialog()`, `lc-dialog:close` and the return of focus waiting on it. It now leaves once
  its exit has had its time, whether or not a frame drew it.

## 0.21.0

Pages restyle, open and load faster, most of all with many components on them. Every rule
names something Chromium can file it under, no `:has()` on the root searches the page, and
tooltips, copy buttons and collapsibles carry no controller each. Most hosts need no edit. A
host that replaced or selected the `lc-tooltip`, `lc-copy` or `lc-collapsible` controllers, opens
a `<dialog>` with its own `showModal()`, or extends `CatalogPicker` reads its entry below.

- **Restyles cost less.** Every kit rule now names a class, id, attribute or element in the part it
  styles, so Chromium tries it only on elements that have one; 150 rules (`:is()` and `:where()`
  lists, `> *`, `:first-child`) were tried on every element in every restyle. A stylesheet test
  holds this. Nothing looks different and no specificity a host can see changed.
- **No `:has()` on the root searches the whole page.** Chromium checked those again across the page
  whenever almost anything changed or entered it, whether the page had a dock or header or not.
  - The dock's room (`--lc-dock-room`) comes from `html[data-lc-dock]`, which the `lc-dock` and
    `lc-nav` controllers set while a dock or a docked nav list shows, so it applies once the
    controller connects rather than at first paint.
  - The modal scroll lock is `html[data-lc-scroll-lock]`, which every kit modal already sets. **A
    `<dialog>` you open with `showModal()` yourself no longer locks the page:** open it with
    `openDialog()`, register it with `registerDialog()`, or call `holdScroll()`
    (`lostcoords/ui/helpers/dismiss_stack`) while it is open.
  - `lc_app_header` sets `--lc-sticky-offset` when it is a child or grandchild of `<body>`. **A header
    deeper in the page** sets `--lc-sticky-offset` on `:root` itself, as a taller header does.
  - A panel clipped under the header (`data-lc-anchor-clipped`) marks its parent
    `data-lc-anchor-clip-host`, which carries the scroll-driven animation.
- **Segmented toggle groups and tabs:** an item is matched by its `data-slot` (`toggle-group-item`
  or `tabs-trigger`). An element of your own inside `lc-toggle-group--segmented` without a
  `data-slot` is no longer styled or sized as an item; give it `data-slot="toggle-group-item"`.
- `lc_section(header: :from_sm)` hides its actions on a phone with `visibility: hidden` instead of
  `display: none`; they are still unfocusable and out of the accessibility tree.
- **A tooltip costs nothing until it is hovered or focused.** Every `lc_tooltip` carried its own
  `lc-tooltip` Stimulus controller and four actions, so a list of 60 cards with three tooltips each
  connected 180 controllers and bound 720 actions on every render, visit and Back. One set of
  listeners on the document now shows every `.lc-tooltip`, whenever it was added, and the
  tooltip's place is worked out only as it opens. Hover, keyboard focus, Escape, the pointer
  crossing onto the tooltip, touch, the top layer and its placing are as before, and the block's
  attributes are still only the trigger's `aria-describedby`. `import "lostcoords/ui"`, which a host
  already makes, starts the listeners. The `lc-tooltip` controller, its actions and the
  `data-lc-tooltip-target` attribute are gone, and the contract lists no `lc-tooltip` controller: a
  host that replaced it with its own `app/javascript/controllers/lc_tooltip_controller.js`, or
  selected `[data-controller~="lc-tooltip"]`, selects `.lc-tooltip` instead, and drops the file.
- **Opening a menu, popover or split button lays the page out once.** `place()` read the anchor,
  the panel's size, the writing direction and the page's scroll between its own writes, so each
  open ran about eleven style recalcs and eight layouts, and the panel's ResizeObserver placed it a
  second time before the first frame. It now reads everything before it writes anything, works out
  the clip at the header's and the dock's edges from those numbers, reads the anchor's direction
  once per opening, and places the panel again only when its size isn't the one it was placed from.
  Where a panel opens, how tall it is, how it flips and clamps at the window's edges, in right to
  left and under the header and the dock are as before. Nothing needs an edit.
- **A segmented toggle group and a tab list say which item is chosen on the group.**
  `lc_toggle_group` and `lc_tabs` render `data-lc-selected` on the group while an item is selected,
  checked or current, `lc-selection` and `lc-tabs` keep it as the choice changes, and the sliding
  fill is drawn by it. It was drawn by a `:has()` that searched every group's subtree in every
  restyle, the costliest rule on a page of groups. A choice something else makes (a native radio in
  a named group, the emoji picker's current section, a script of yours setting `aria-pressed`,
  `aria-checked`, `aria-selected` or `aria-current` on an item) is still found among the group's
  own children, which stays cheap. Upgrading: in a segmented track of your own whose items are
  wrapped in another element, such as an `lc_tooltip`, the chosen item now paints its own fill,
  without the slide; set `data-lc-selected` on the group while an item is chosen to keep the slide.
- **A nav list says it has a current link on the list.** `lc_nav_list` renders `data-lc-current`
  while a link is the current page and `lc-nav` keeps it as links are pressed; the sliding indicator
  shows by it, not by a `:has()` that searched the list in every restyle. Upgrading: a script of
  yours that marks a nav list's link `aria-current="page"` itself, in a list rendered with none
  current, sets `data-lc-current` on the list too, or the indicator stays hidden (the link still
  paints its own mark); one that unmarks every link removes it.
- **A copy button holds one content, and costs nothing until it is pressed.** `lc_copy_button`
  rendered its idle, copied and error contents, each with its own icon and label, and carried an
  `lc-copy` controller and action: 720 buttons were 10,800 elements and 720 controllers. It now
  renders one content whose icon (one `<svg>` with each state's path) and label follow
  `data-state`, and one click listener on the document copies for every copy button, started by
  `import "lostcoords/ui"`, which a host already makes. The button keeps the width of the widest
  label, its status region announces as before, and `lc-copy:copied` and `lc-copy:error` still
  bubble from its root. The new state now rises and fades in where the old one crossfaded out.
  Upgrading:
  - The `lc-copy` controller, its `data-action` and the `data-lc-copy-target` attributes are gone,
    and the contract lists no `lc-copy` controller. A host that replaced it with its own
    `app/javascript/controllers/lc_copy_controller.js`, or selected
    `[data-controller~="lc-copy"]`, selects `.lc-copy` instead, and drops the file.
  - The values are `data-lc-copy-value`, `data-lc-copy-source` and `data-lc-copy-reset-after`
    (they were `data-lc-copy-value-value`, `data-lc-copy-source-value` and
    `data-lc-copy-reset-after-value`), and the status region is `[data-lc-copy-status]` (it was
    `[data-lc-copy-target="status"]`). Rename them where your markup or tests set or read them.
  - There is one `[data-slot="copy-content"]`, with a `[data-slot="copy-label"]` inside it when
    the button has a label. A selector for `[data-copy-state="copied"]` and the like matches the
    icon's path for that state now; read the root's `data-state` instead.
- **A collapsible carries no controller.** One click listener on the document, started by
  `import "lostcoords/ui"`, eases every `details.lc-collapsible` (`lc_collapsible` and
  `lc_list_row(collapsible: true)`) open and shut and keeps what it reveals on screen, as the
  `lc-collapsible` controller did for each one. The controller and its `data-action` are gone, and
  the contract lists no `lc-collapsible` controller: a host that replaced it with its own
  `app/javascript/controllers/lc_collapsible_controller.js` drops the file, and a `<details>` of
  your own that took the controller by hand takes the `lc-collapsible` class instead.
- **One click listener opens every dialog from elsewhere.** Each `lc_dialog` added its own click
  listener on the document for `data-lc-dialog-open`, so a page of 60 dialogs ran 60 handlers on
  every click. One listener now serves them all; the first dialog connected with the named id
  opens, as before. Nothing needs an edit.
- **Opening and closing the emoji picker takes about 40% less work.** Opening it styled and laid out
  all of its 1923 emoji, measured every category, and wrote a tabindex and an aria-selected on each
  emoji; closing it restyled them all. Now only the emoji near the screen are styled and laid out
  (`content-visibility: auto` on the catalog's grids). A grid further off stands in at its exact
  height, which the picker works out from the grid on screen, so a category link still lands on
  its section. The current category comes from an IntersectionObserver, the catalog's emoji arrive
  with `tabindex="-1"`, the search index is built once per catalog and page, and only the emoji
  whose selection or tone changes are written. On a phone (4x CPU) closing it takes 48ms to the
  next frame instead of 112, it restyles 2986 elements as it opens instead of 5002, and a page of 180
  pickers runs 315ms of script as it loads instead of 517. Nothing needs an edit; what a host can
  see:
  - The picker's parts carry no `data-action`: the trigger, the quick choices, the panel, the
    search field, the tone menu, the category links, the body and the Try again button. The picker
    hears their events on its root (`div.lc-emoji-picker`) instead of through 25 actions. Find the
    parts by `data-slot` or `data-lc-emoji-picker-target` rather than by
    `[data-action~="lc-emoji-picker#…"]`. Actions you add with `trigger_attributes:` or
    `panel_attributes:` still run, now before the picker's own handling.
  - The catalog's URL has a new version (`…-search-v5`), so browsers fetch it once more. A copy of
    your own (`catalog_url:`) keeps working; copy the new one to get `tabindex="-1"` on its emoji,
    which makes the first open cheaper.
  - The skin-tone menu renders Default as checked, which is what the picker shows until a tone is
    chosen.
  - A picker of your own that extends `CatalogPicker` gets the faster category tracking with no
    edit. Its sections must follow on from each other, as `lc_picker_panel`'s do: the current one
    is the one across a line 8px under the top of the body. `onBodyScroll` and
    `updateActiveSectionFromScroll` are gone; `observeSections()` starts the tracking.
    `toggle(event, control)` and `jumpTo(event, tab)` take the pressed control when the event is
    heard above it. The current category now follows a section that moves without a scroll, and is
    right again as soon as a search is cleared; it changes at the section's exact top, which can be
    a pixel before or after the whole pixel the old measure rounded to.
- **A move in a list writes two tabindexes.** `rove` (`lostcoords/ui/helpers/roving_focus`) set the
  tabindex of every item on every move, and each write restyles its item: a move in the emoji grid
  wrote 3846 of them, now 2. Tabs and toggle groups rove through it too. It writes the `tabindex`
  attribute, as before, and only where it changes.
- **The table of contents measures nothing as the page scrolls.** `lc_toc` read the position of
  every section, and the scroll margin of each, on every scroll frame, which made the browser
  finish any pending style first. Now IntersectionObservers say when the current section can
  change (a section's top reaching its line, a section's top reaching the bottom of the screen, the
  page reaching its end), and only then is it worked out, the same way as before: the same link is
  marked at every scroll position. The mark arrives a frame after the scroll that moves it, where it
  used to arrive in the same frame. It also follows sections that move without a scroll, such as
  content loading above them. It finds its sections when it connects and on a resize; a section
  added to the page later is followed once the toc reconnects or the window resizes.

## 0.20.1

- **An icon trigger takes `trigger_variant:`.** `lc_menu`, `lc_popover` and `lc_dialog` with
  `trigger: :icon` drew a quiet ghost icon button whatever variant was asked for, so a menu given
  `trigger_variant: :secondary` sat unfilled beside filled secondary icon buttons. The icon trigger
  now takes the variant's fill, and is quiet (a ghost whose icon grows when it is hovered, focused
  or open) only when no variant is given. The button trigger is still secondary without one, so
  `trigger_variant:` defaults to `nil` in the docs. An icon trigger that passed
  `trigger_variant: :ghost` is no longer quiet; drop the option to keep it quiet.

## 0.20.0

- **`lc_docs_shell` and `lc_pager` are kit components again**, after 0.18.0 moved them into the
  docs app. The shell lays out a sidebar, the page and a contents column; below lg the sidebar's
  navigation is a menu above the page, and the contents column shows from xl. The contents column
  stacks whatever it is given, such as a toc above a list of related pages, and
  `--lc-docs-shell-sidebar-width` and `--lc-docs-shell-contents-width` widen either column. The
  sidebar keeps its scroll position from page to page with the `lc-scroll-keeper` controller,
  which is the kit's again too. If you copied either helper from `test/dummy`, delete the copy and
  its locale keys. Two options take the kit's names: `main:` is `main_attributes:`, and the
  pager's `compact: true` is `variant: :icons`.

## 0.19.0

Controls look the same on a phone as with a mouse, and a finger still hits 44px. Nothing needs an
edit; phones look different:

- **Controls are 32, 40 and 48px on every pointer** (`sm`, `md`, `lg`). Since 0.16.0 a touch
  screen drew them at 44, 48 and 56px, which made a phone's chips, bars and map buttons a size
  bigger than the same app on a laptop and than the maps and mail apps people compare it with.
  Apple's 44pt and Android's 48dp measure the target, not the drawing: a Material chip is drawn 32dp
  and hit at 48dp.
- **A small control is hit over an invisible 44px layer on a touch screen.** Buttons, icon
  buttons, chips, segment items, select triggers and the search trigger take `lc-target`, a
  transparent `::before` centred on the control that reaches to `--spacing-target` (2.75rem) and
  never shrinks a larger one. Icon buttons, select triggers and the search trigger are
  `position: relative` now, to hold it. A host control of its own takes it with
  `@apply lc-target` and a non-static position.
- **Rows and fields grow to a target instead.** On a touch screen menu items, picker options, nav
  links, chevron collapsibles, breadcrumb links, choice rows, bare checkboxes, emoji cells and plain
  fields are at least `--spacing-target` tall. A row of pills that scrolls sideways pads its top and
  bottom by as far as a small pill's layer reaches (`lc-target-room`), so its scroller doesn't clip
  it.
- **Upgrading:** a host that read `--spacing-control-sm` as "44px on touch" reads
  `--spacing-target` instead. A host that wants the old phone sizes sets `--spacing-control-sm`,
  `-md` and `-lg` to 2.75rem, 3rem and 3.5rem under `@media (pointer: coarse)` in its own theme.

## 0.18.8

- **A button no longer flickers when the pointer rests on its bottom edge.** The hover lift moved
  the button, and with it the place that counts as hovered, so the pointer fell off, the button
  dropped back, and the hover began again every frame. `.lc-button` now has an invisible `::after`
  over its resting box that moves the opposite way, so the hovered area stays where the button sits.
  The button is `position: relative` now.

## 0.18.7

- **`lc_app_header`'s glass fades in over 300ms again, both ways.** In 0.18.6 it followed the
  scroll over its first 24px, so one wheel tick or trackpad flick finished it in a frame. The scroll
  now switches `--lc-app-header-scrolled` from 0 to 1 at 8px, as the old controller did, and the
  glass eases over its own transition. A host that moves its header content by the variable eases
  too when it puts a transition on what reads it. The variable starts at 0, since the scroll
  timeline resolves a frame after the first paint and a header that started at 1 faded out on every
  load; where scroll-driven animation is missing it is still 1.

## 0.18.6

Nothing follows the scroll in a script any more, and a quieter look: fields are filled, chips sit on
the hover fill, and a switcher marks its choice in the primary colour.

### Nothing follows the scroll in a script

- **A floating panel is tied to its trigger with CSS anchor positioning** (menus, popovers, split
  button menus, tooltips, picker panels), so it scrolls with the page and never trails it by a
  frame. `place()` chooses the side, height and place along the trigger as the panel opens and again
  only when the panel or the window changes size; it has no scroll listener. A panel on the page
  passes under the sticky header and the dock as page content does, cut by a scroll-driven
  `clip-path`. Without anchor positioning a panel is placed once and the page holds still while it
  is open.
- **The page scrolls behind a picker panel from sm up** (`data-lc-page-scrolls`), as it does behind a
  menu. Below sm a picker is a sheet and still holds the page.
- **A closing panel fades out where it is.** A picker cleared its place on `close` while its exit
  was still running, and a closed dialog is placed from the top of the page, so it jumped by however
  far the page was scrolled.
- **`lc_app_header`'s glass comes in by a scroll-driven animation**, read as the public
  `--lc-app-header-scrolled` (0 at the top, 1 a little way down; 1 where scroll-driven animation is
  missing). **Removed:** the `lc-app-header` controller and `data-scrolled`. Migration: replace
  `in-data-scrolled:` variants and `[data-scrolled]` selectors with a calc on
  `--lc-app-header-scrolled`, and drop any pin or reference to `controllers/lc_app_header_controller`.
- **`lc_nav_list`'s indicator sits on the current link by anchor positioning**, and a row's edge fades
  are scroll-driven. The controller only keeps the dock's keyboard watch and scrolls the current link
  into view once. **Removed:** `data-indicator` and `data-overflow-start/end`. The indicator slides
  between pages in a view transition when the nav has a `transition_name:`.
- **Waiting for a panel's exit leaves out scroll-driven animations** (`finished()` in
  `helpers/top_layer.js`), which never end.

### Look

- **Text fields rest without an edge**, filled with `--lc-tile-bg` on a card or the new
  `--lc-field-fill` (a 6% wash of the ink) elsewhere; the `--input` edge shows on hover. Read-only
  and disabled fields are a shade darker, an invalid one keeps its red edge. The emoji picker's
  choices and `lc_select_trigger(variant: :field)` follow. A field at rest has no 3:1 edge
  (WCAG 1.4.11); the hovered edge is held to 3:1 instead.
- **Chips (`lc_toggle`) and filled select triggers rest on the new `--lc-pill-bg`**: `--accent` on the
  page, the fill of a nav list's current tab, and `--secondary` inside a card, list group, dialog or
  popover. **Removed:** `--lc-toggle-edge`. Migration: set `--lc-pill-bg` where you set it.
- **A switcher marks its chosen item in the primary colour, never an edge**: `lc_toggle_group`'s
  chosen segment sits on the page fill with a small shadow (a raised fill in dark mode), and a nav
  list's current link takes a primary ink held to 4.5:1 on its fill. The dock's edge shadows are gone.
- **Modal dialogs and sheets take the page fill** (`--background`), so cards stand off them as on the
  page; menus, popovers, picker panels and anchored or context dialogs keep `--popover`.
- **`lc_menu_checkbox(look: :switch)`** draws a switch in place of the check; forced colours show the
  check.
- **The avatar ring's fill stops at its gap.** It painted the gap over the fill, whose antialiased
  edge showed as a sliver; the gap is now a transparent border, and the ring width is a whole pixel.
- **A row with a focused text field, select or textarea inside leaves the field to ring itself.**
- **The search trigger is a default-height control** from sm up.
- **An emoji picker with no quick choices is never pressed**: its trigger is the field itself.

## 0.18.5

Architecture, and one breakpoint standard. Each component declares its surface once, the three
searchable lists share one core, the interaction states are named once, and the CSS is phone first
with Tailwind's named breakpoints. Nothing is meant to look different, except where the table says.

### One definition per component

- **Each helper's component declares its options, flags, positional arguments, removed options
  and public names once** (`Lostcoords::Ui::Component`: `component`, `option`, `flag`, `argument`,
  `removed`, `parse`). The helpers check their options with it, the docs print every row of their
  inputs tables from it, and `Lostcoords::Ui::Contract` lists what the components declare instead
  of scanning the source. A test fails if the CSS, JS or Ruby uses a public name nothing declares,
  or the other way round; that test replaces the pinned `test/contract.json`.
- **A part's options are declared with its component's** (`only: :link` for `nav.link`), so
  `nav.link`, `toc.link`, `tabs.panel`, `dock.menu` and `dock.action` check their values, refuse
  removed options and have a line of docs each, as helpers do. `dialog.close` takes `lc_button`'s
  options, and `header.nav` and `dock.nav` take `lc_nav_list`'s.
- **A removed option raises with what to write instead**, from its component's `removed` line.
  `lc_toggle_group_item(active:)` raises again; 0.18.5's first build let it through as an attribute.
- **`form.file_drop` and `form.field` take their defaults from `lc_file_drop` and `lc_field`**
  instead of repeating them.

### One searchable list

- **`helpers/listbox.js` holds what `lc_search`, the emoji picker and every `CatalogPicker` share**:
  NFKC and locale lower-casing, so full-width Latin (`ＵＳＤ`) and half-width kana (`ｾﾝ`) find what
  their usual forms find; matching and ranking; the keys; and the polite status. The query keeps
  its case: `lc_search` sends it, dispatches it and shows it as typed, folded only to compare. Focus moves
  between the field and the options (roving tabindex), never `aria-activedescendant`.
- **Several words find an option in any order** in a picker too: "dollar us" finds the US dollar,
  as it already found a row in `lc_search`.
- **A `lang` that is no language tag**, such as `en_US`, no longer breaks every search.
- **A key typed in a picker's search reads no layout**; only ArrowDown and Enter look for an option.
- **A search with no results says the empty note in its status**, as the emoji picker already did,
  instead of "0 results".

### Interaction states

- **`lc-press-fill`, `lc-row-press`, `lc-selected-fill` and `lc-selected-mark`** name the press
  fill, the `--accent` row and chip press, and the forced-colors fill and mark once. Every
  component applies them; a control of your own can too. In forced colors a chosen chip, segment,
  row or applied filter is filled Highlight with HighlightText, as the system marks a chosen item,
  and its focus ring shows inside the fill.
- **Both press rules answer a hover only where the pointer can hover**, so a tapped button or row
  on a phone no longer stays filled, and a press still shows everywhere.
- **List rows that are links, list choices, emoji options and the search trigger use `lc-row-press`**
  like menu items and row links. A link row now also shows a press, and a disabled choice no
  longer hovers. `--lc-row-hover-bg` names another fill: a destructive item sets it.
- **`lc-press-fill` leaves the text colour alone** on a control that names no `--lc-button-ink`.
- **Reduced-motion guards go through `motion-safe` and `motion-reduce`**, never a media query of
  their own; a chevron's turn is under `motion-safe` too.

### Breakpoints

- **Phone first, Tailwind's `sm`, `md` and `lg` only.** Below `sm` is the phone layout, `sm` and up
  the wide one, and `md` and `lg` are for page layout only; `xl` is the third column of
  `lc_columns(count: 3)` and nothing else. A `max-*` query says why in an `exception:` comment, and
  `bin/house-rules` fails on a number in a viewport or a container query, a bare `max-*` query, or
  a viewport query in a component that asks its container. The foundations page says what each
  breakpoint means.
- **JS reads `--breakpoint-sm`** (`PHONE_QUERY`), which the theme now writes out.
- **List sections and groups are containers.** A row is padded for the room it has, so a list in a
  desktop sheet lays out as it does on a phone. A container takes no width from its content: in a
  parent that sizes to its content (a flex row item, a popover, `w-fit`) a list is 20rem wide, so
  give it a width there. An `lc_list_item` outside a list group keeps the phone padding.
- **A layout spec** checks the shell, a dialog, a sheet, a picker and a form at 568×320, 768×1024
  and 640×400 (a 1280 desktop zoomed to 200%), and with WCAG text spacing at 390, in Chromium.

### Fixed

- **An anchored dialog lines up with its opener where scrollbars take room** (Windows, Linux): it
  sat a scrollbar's width, 15px, to the left.

| before | after |
| --- | --- |
| `lc-phone:` | `max-sm:` |
| `Lostcoords::Ui::Alert::TONES`, `Badge::TONES` and the other value constants | `Lostcoords::Ui::Alert.values(:tone)` |
| `lc_option!(value, allowed, name)` in a helper of your own | `extend Lostcoords::Ui::Component` with an `option`, then `parse` |
| `Lostcoords::Ui::Support::REMOVED_OPTIONS` | each component's `removed` lines, which `parse` reads |
| `test/contract.json` and `UPDATE_CONTRACT=1` | the components' declarations; `Contract.to_h` and `/contract.json` are unchanged |
| `--accent` redefined on an element to change a row's or a menu item's hover fill | `--lc-row-hover-bg` |
| A `CatalogPicker` subclass that overrides `score` or `announce` | `rank` and `showMatches` from `lostcoords/ui/helpers/listbox` |
| A status checked for "0 results" | the empty note |
| List rows padded wide from the `sm` viewport | from a 36rem list group (`@xl` container) |
| Phone glass (the tighter blur, solid menus) below `md` | below `sm` |
| `lc_search`'s trigger widening again from `xl` | 16rem from `sm` |
| A forced-colors border on a chosen chip, segment or applied filter, or an outline on a chosen row | a Highlight fill with HighlightText (`lc-selected-fill`) |
| `form.error_summary(title: nil)` and other explicit `nil`s rendered no title | `nil` takes the option's default, unless the option says nil means none (`allow_nil:`, as on `shortcut:` and a spinner's `label:`) |

## 0.18.4

What wariwari needed to stop overriding the kit: tabs that become the phone's dock, dialogs and
panels opened from anywhere, fills that follow their surface, and rows, fields and Japanese text
that need no patches. Some markup changed; the table says what to do.

### Shell

- **A nav list with `dock:` is the phone's dock wherever it renders.** `lc_nav_list(layout: :row,
  dock: :sm)` is a row of tabs where you put it from sm up, and below sm the fixed glass dock at
  the bottom of the screen, with the dock's safe-area spacing, keyboard hiding and room at the
  page's end. An `lc_dock` holding only a menu sits at its end; the nav list leaves room for its
  button whenever the page has an `lc_dock`, shown or hidden, so the tabs keep one width. Inside
  `lc_dock` (`dock.nav`) it stays in the dock's row.
- **The page keeps the dock's room only while a dock shows.** `--lc-dock-room` is defined while a
  dock or docked nav list is on screen and the keyboard is shut, and the body's
  `padding-block-end` keeps it clear. The `dock-space` spacer after `lc_dock` is gone.
  `--lc-dock-edge`, `--lc-dock-bottom` and `--lc-dock-size` are on the root for your own layout.
- **`lc_app_header(glass: :bar)`** gives the scrolled bar the bar glass, for a bar narrower than
  the page (`bar_attributes: { class: "max-w-…" }`) that reads as a floating pill. The default
  stays `:thick`. The header's sides are the gutter or the safe area, whichever is wider, at every
  width.
- **`transition_name:`** on `lc_app_header`, `lc_dock` and `lc_nav_list` names the element only
  while a view transition runs, so it holds still as pages change.
- **Toasts clear the sticky header and the dock** by default.
- **`lc_menu_option(current: true)`** marks the link to the page the reader is on:
  `aria-current="page"` and the primary colour.

### Overlays

- **`data-lc-dialog-open="<id>"`** on any element opens that dialog, as `popovertarget` opens a
  popover: a menu option, a toast's link, a button far away. The dialog needs its `lc-dialog`
  host. A context dialog opens beside the element pressed.
- **`lc_dialog(anchored: true)`** opens a dialog of any size beside the control that opened it
  from sm up, over a clear backdrop, as a picker panel opens. Opened from an option in a menu or
  popover, which closes, it opens beside its own trigger instead.
- **A context dialog opened low on the screen is held by its bottom edge**, so content that
  arrives after it opens (a Turbo frame) grows it upward instead of off the screen.
- **`lc-menu:before-open` and `lc-popover:before-open`** fire on the host before a panel opens,
  with `{ panel, opener }`. Cancel the event to keep it shut, or fill the panel there.
- **Several triggers for one panel.** With `trigger: false` in a host of yours, any button whose
  `aria-controls` names the panel opens it beside itself, and focus returns to it.
  `popover.trigger { |attrs| … }` (and `menu.trigger`) swaps in your own element as the trigger.
- **A menu or popover is as tall as the room on the side it opens on**, and scrolls past that;
  one that fits on neither side takes the side with more room. The menu's fixed
  `min(24rem, 70vh)` cap is gone.
- **A dialog's frame is drawn outside its box**, as a card's is, so its content is exactly
  `--lc-dialog-width` wide.

### Surfaces

- **Fields and tiles on a surface share its fill.** Outlined fields (`lc_input`, `lc_textarea`,
  `lc_select`, an input group, an emoji choice) take `--lc-tile-bg` like the choice tiles, badges
  and alerts beside them: clear on the page, the page's colour on a card or list. A grey card's
  fields are white, like its tiles. Read-only, disabled and autofilled fields tint that fill.
- **`lc_card(variant: :page)`** fills a card with the page's colour, for a card on a muted band.
  Its tiles take the muted fill and its fields stay clear, as on the page.

### Rows and fields

- **`lc_list_row(title, collapsible: true, open:)`** is a row that opens: the row is the summary,
  with a chevron that turns, and the block opens below it with the row's padding.
- **`tone: :destructive`** on `lc_list_row` and `lc_list_item`: the "Delete account" row, in
  destructive ink with a destructive hover. An `lc_list_item(as: :button)` fills its row and hovers.
- **An invalid control marks its row**: a list row or field holding `aria-invalid="true"` takes the
  destructive tint, as a card tints its edge.
- **`lc_row_link(bleed: true)`** pulls the row out by its own padding, so its text lines up with
  the card's text and its hover has room.
- **A plain icon badge is as tall as its glyph**, so an emoji in a row of text doesn't make the row
  taller.
- **A `:plain` input is a 44px target on a touch screen** without making its row taller.
- **A plain date or time in a form row** is as wide as its value, fills on hover and focus, and
  opens its picker from a press anywhere on it.
- **Date and time fields keep WebKit's value box inside the field.**
- **`lc_input(type: :otp)`** is centred, in even, spaced digits (`.lc-input--otp`).

### Base and small parts

- **No double-tap delay and no tap highlight** on links and controls (`touch-action:
  manipulation`, a transparent tap highlight), in the base layer beside the focus ring.
- **Japanese line breaking for plain elements**: `p`, `li` and headings break strictly, a
  paragraph doesn't end on a line of one or two characters, and (in Chrome) headings break between
  phrases. `--tracking-tight` is none in Japanese.
- **An alert's title and description keep the alert's ink**, whatever a host sets on `p`.
- **A colour avatar's initials are white in both themes**; `--lc-avatar-color` gives a light colour
  a dark ink. `color:` is meant for a fixed colour: a theme colour such as `var(--primary)`, which
  turns light in dark mode, needs its own `--lc-avatar-color`.
- **A file drop in a submitting form** (`form[aria-busy="true"]`) is dimmed and takes no files.
- **`.lc-picker-option`** is an option row for a picker's listbox: your layout inside, the kit's
  hover, focus and `aria-selected` fill around it. A picker's body fades where it scrolls.
- **A toggle's `icon:` takes your own markup**, such as an emoji: with `icon_only: true` a toggle
  group item is a square emoji tab named by its label.

| before | after |
| --- | --- |
| `<div data-slot="dock-space">` after `lc_dock`, and CSS that sized it | removed; the body's end keeps `var(--lc-dock-room, 0px)`. Drop your own copies of the dock's height (`padding-bottom: calc(...)`) |
| `lc_nav_list(dock: …)` placed with your own fixed positioning and an `lc_glass` behind it | remove both: the nav list places itself and brings its glass (`data-slot="nav-glass"`) |
| A hidden `lc_dock` kept on the page so the keyboard watch hid your docked tabs | remove it: a docked nav list watches the keyboard itself |
| `view-transition-name` set on the header, dock or tabs with your own classes | `transition_name: "<name>"` |
| A window event or controller of your own to open a dialog from a menu | `data: { lc_dialog_open: "<dialog id>" }` on the option |
| `[--lc-surface:var(--background)]` on a card, and `bg-muted` on its badges | `lc_card(variant: :page)` |
| A field on a card that should stay clear | set `--lc-tile-bg: initial` on its wrapper |
| A `<details>` list row with `lc-collapsible` wiring, a hand chevron and marker hiding | `lc_list_row(title, collapsible: true) { body }` |
| `text-destructive hover:bg-…` on a list item | `tone: :destructive` |
| `has-aria-invalid:bg-…` on a list field | nothing: the kit tints it |
| `-mx-2` on a row link in a card | `bleed: true` |
| `-my-*` on a plain icon badge | nothing |
| `max-sm:min-h-11 max-sm:-my-1` on a `:plain` input | nothing |
| `w-auto [field-sizing:content] hover:bg-… [&::-webkit-calendar-picker-indicator]:hidden` on a plain date or time, and `showPicker()` on click | nothing |
| `text-center tabular-nums tracking-[…]` on a code field | `type: :otp` |
| `touch-action` and `-webkit-tap-highlight-color` rules of your own | nothing |
| `line-break`, `text-wrap-style` and `word-break: auto-phrase` rules for Japanese `p`, `li` and headings | nothing |
| `--lc-avatar-color: white` at the root, and resetting it on plain avatars | nothing |
| `aria-busy:[&_[data-slot=file-drop]]:…` on a form | nothing |
| A listbox option styled with utilities | `class="lc-picker-option"` |
| `mask-image` fades on a picker's body | nothing |
| `aspect-square px-0 text-lg` on an emoji toggle group item | `icon: tag.span(emoji), icon_only: true` with the label as its name |
| `.lc-menu`'s `max-block-size: min(24rem, 70vh)` | the panel's room on its side; set `max-block-size` on your menu if you want it shorter |

## 0.18.3

Fixes found running the browser specs on Linux, where scrollbars take room and WebKit paints in
software, and the rest of ARCH-37. Nothing to migrate.

- **A modal's backdrop covers the scrollbar gutter.** The page keeps a gutter for its scrollbar so
  it doesn't shift when a dialog locks the scroll. Where scrollbars take room (Windows, Linux),
  that gutter stayed an undimmed strip beside the backdrop, and a phone sheet in a narrow window
  stopped short of it. Both now reach the window's edge.
- **Reduced motion starts no transitions.** It set every element's transition to 0.01ms, and
  since an element transitions `all` properties by default, every style change started a
  transition on every element. Transitions now take no time at all; animations still jump to
  their end.
- **The nav indicator sits exactly under its link.** It measured links in whole pixels, so under a
  dock's cells, which share the row's width, it could sit half a pixel off.
- **A `lang="ja"` passage takes Japanese type**, as a Japanese page does: its headings take the
  Japanese stack and its text the 0.02em tracking.

## 0.18.2

The last of 0.18: every public setting is documented, every helper's options table lists its
values, and the emoji picker and error summary are finished. Some names changed; the table says
what to do.

- **The kit's own working values are `--_lc-*`.** A public `--lc-*` variable is one you may set,
  and each has a row in the theming guide: `bin/house-rules` checks it against the contract. The
  values the kit only passes between its own rules took the `--_lc-` prefix and left the contract.
- **Sheets, dialogs and glass panels are surfaces of their own.** Rendered inside a card or a list,
  they took its `--lc-surface` and tile fill (`--lc-tile-bg`). Now they reset both, so a filled
  control in a sheet has the same fill wherever the sheet was rendered.
- **The emoji picker's skin-tone button** is a quiet icon button at the search field's height and
  fill (`.lc-emoji-picker-tones`), and the category strip scrolls the current category's tab into
  view, so the last ones are reachable on a phone.
- **`lc_error_summary` takes a model's errors** (`record.errors`, or some of them) and plain
  strings as well as `[message, control_id]` pairs, and `nil` renders nothing. A form without the
  kit's builder can show the same summary as `form.error_summary`.
- **Each helper's inputs table** in the docs lists the values of every option with a fixed set,
  read from the kit's option lists.
- **One test for a text field:** `isTextEntry(element)` in `lostcoords/ui/helpers/roving_focus`,
  used by keyboard navigation, the focus mark and the dock.

| before | after |
| --- | --- |
| `--lc-dialog-from`, `--lc-dialog-top`, `--lc-dialog-right`, `--lc-panel-from`, `--lc-picker-panel-from`, `--lc-sheet-floor`, `--lc-sheet-offscreen`, `--lc-dock-action-index`, `--lc-hairline-all/top/bottom/start/end`, `--lc-nav-fade-start/end`, `--lc-scroll-fade-start/end`, `--lc-prose-flow`, `--lc-squircle`, `--lc-toggle-current`, `--lc-toggle-item-radius` | private (`--_lc-*`); set the public setting the theming guide lists instead |
| `--lc-phone-max` | removed; media queries can't read it. In JS, `PHONE_QUERY` from `lostcoords/ui/helpers/viewport` |
| `TEXT_ENTRY` from `lostcoords/ui/helpers/viewport` | `isTextEntry(element)` from `lostcoords/ui/helpers/roving_focus` |
| A sheet or dialog inside a card drew its tiles with the card's `--lc-tile-bg` | set `--lc-tile-bg` on the sheet itself if you want a different fill there |

## 0.18.1

Two fixes found running wariwari's tests in Safari on 0.18.0. Nothing to migrate.

- A menu, popover or tooltip that was closing when a Turbo refresh morphed the page stayed open,
  empty, in Safari and Firefox: the morph took away the mark its exit waits on. The mark now stays
  through a morph.
- A panel and the dock's menu are as wide as their content wherever they are placed. They used to
  shrink to the room beside them, so placing one changed its size, which moved it again, and Safari
  reported a `ResizeObserver` loop.

## 0.18.0

The kit rebuilt on three ideas. Its elements carry `lc-*` classes that one stylesheet styles, so a
utility of yours always wins. Everything that opens is in the browser's top layer, ordered by one
dismiss stack. And options share one vocabulary. Almost every helper changed, so this section is
a migration table. In 0.18 an option that was renamed or removed raises an `ArgumentError` that
names its replacement, and `assert_lc_contract` (see the README) lists every kit class, variable
and attribute your app uses that no longer exists.

### Install and CSS

| before | after |
| --- | --- |
| 14 imports (`base.css`, `core.css`, `components/*.css`) | `@import "../builds/tailwind/lostcoords_ui.css";` |
| `@layer theme, base, layout, components, modules, utilities;` | drop `modules`; plain `@import "tailwindcss";` works |
| `@plugin "@tailwindcss/typography";` for `lc_prose` | remove it unless the app uses `prose` itself |
| `import { confirm } from "lostcoords/ui/helpers/confirm"; Turbo.config.forms.confirm = confirm` | `import "lostcoords/ui"` |
| `import { registerControllers } from "lostcoords/ui"` | `lazyLoadControllersFrom("controllers", application)` |
| `lc_button_class(variant: :secondary, size: :sm)` and every other `lc_*_class` builder | the classes: `"lc-button lc-button--secondary lc-button--sm"`, `"lc-card"`, `"lc-link lc-link--primary"`, `"lc-glass lc-glass--menu"`, `"lc-toggle"`, `"lc-section-header"`, `"lc-stack lc-stack--heading"`, `"lc-text lc-text--small lc-text--muted"` |
| Kit elements carried Tailwind utilities; `lc_tw` resolved a caller's `class:` against them | kit elements carry `lc-*` classes in the `components.lc` layer; a caller's utility wins by layer. A selector of yours that matched a kit utility (`[class*="rounded-full"]`, `.h-control-md`) must match the `lc-*` class or the `data-slot` |
| The gem's stylesheets carried `@source` lines | none: Ruby emits no utilities |
| `data-theme="system"`, `data-surface="canvas"`, `--lc-density`, `@variant lc-dark-tokens`, `lc-trim` | removed |
| `--lc-inset`, `--lc-gutter`, `--lc-control-sm/md/lg`, `--lc-z-raised`, `--lc-z-sticky` | `--spacing-inset`, `--spacing-gutter`, `--spacing-control-sm/md/lg`, `--z-index-raised`, `--z-index-sticky` |
| `--lc-z-popover`, `--lc-z-overlay`, `--lc-z-toast` | removed; overlays are in the top layer |
| `--lc-avatar-cutout`, `--lc-card-bg` | `--lc-surface`, set on the surface that holds the component |
| `--table-rule` | `--lc-table-rule` |
| Ruby `>= 3.2`, Rails `>= 8.0` | Ruby `>= 4.0`, Rails `>= 8.1` |
| `rake lostcoords:ui:components`, `:builders`, `Lostcoords::Ui::TOKENS` | removed; `Lostcoords::Ui::Contract.to_h` lists what an app may hook into |

### Removed components

| before | after |
| --- | --- |
| `lc_sidebar`, `lc_stats`, `lc_stat`, `lc_time`, `lc_hovercard`, `lc_char_counter`, `lc_kbd`, `lc_shortcut_data`, `data-controller="lc-shortcut"` | removed; `lc_search(shortcut: "mod+k")` stays |
| `lc_code_block`, `lc_docs_shell`, `lc_pager` | live in the docs app; copy them from `test/dummy` if needed |
| `lc_tab_bar { tabs.link "A", url, count: 3 }` | `lc_nav_list(label:, layout: :row, indicator: :underline) { nav.link "A", url, count: 3 }`; for equal-width tabs add `class: "[&_li]:flex-1"` |
| `popover: true` on any helper, `lc-light-dismiss`, `data-lc-popover-close` | `lc_popover` or `lc_menu` |
| the card builder (`card.header`, `card.title`, …) | `lc_section_header`, `lc_heading`, your own markup |

### Option vocabulary

A look is `variant:`, a colour role `tone:`, a scale `size:`. A state takes its ARIA name. A part's
attributes are `<part>_attributes:`. The resting tone is `:default`.

| before | after |
| --- | --- |
| `lc_icon("plus", options: { class: "size-4" })`, `path_options:` | `lc_icon("plus", class: "size-4")`; `label: "Add"` for a named icon |
| `lc_button(variant: :destructive)` | `tone: :destructive` |
| `lc_button(as: :span)`, `expanded_icon:` | removed; a button with `aria-expanded` turns its trailing icon |
| `lc_toggle(active: true)`, `ghost: true`, `name:`, `value:`, `input:` | `pressed: true`, `variant: :dashed`; a radio chip is an item of `lc_toggle_group(variant: :pills, name:)` |
| `lc_input(plain: true)`, `lc_list_field(surface: false)` | `variant: :plain` |
| `lc_glass(thick: true)` | `variant: :thick` |
| `lc_nav_list(compact: true)`, `nav.link(indent:)` | removed; `lc_toc` is the "on this page" list |
| `lc_nav_list(layout: :responsive, indicator: true)`, `layout: :dock` | `layout: :row, dock: :sm` |
| `nav.link(current: false)` by default | `current: :auto`: the link to the current page marks itself |
| `lc_row_link(picked: true)` | `current: true` on a link, `pressed: true` on a button |
| `lc_badge(tone: :neutral)`, `lc_icon_badge(tone: :neutral)` | `tone: :default` |
| `lc_avatar(content, alt:, ink:, linked:)`, `size: :xxl` | `lc_avatar(name, initials:, color:, ring:)`, `size: :"2xl"` or any spacing step; `ink:` removed |
| `lc_avatar_stack(compact: true, row: {})` | `size: :sm`, `row_attributes: {}` |
| `lc_card(href:)`, `interactive:` | `lc_card { … lc_link(title, url, stretch: true) … }` |
| A destructive badge or button tinted its card's edge | only an invalid control or a destructive alert does; `lc_card(tone: :destructive)` for a danger card |
| `lc_list_group(as:)`, rows as direct children | always `<ul role="list">` with an `<li>` around each row; a stream that appends a row appends the `<li>`. `role:` raises: wrap the group in the element that carries the role. Everything directly in a group is a row: put a collapsible, a fieldset or other markup of your own inside `lc_list_row(padding: :none) { … }` (or `as: :fieldset`), which makes it one list item and keeps the rows inside it from becoming items too |
| `lc_list_row(choice:, name:, value:, checked:, input:, as:, padded: false)` | `lc_list_choice(title, name:, value:, checked:, input_attributes:)`; `padding: :none` |
| `lc_table { … }` rendered a bare table | it wraps itself in a scroll region and needs `label:`; `scroll: false` for the bare table |
| `lc_tabs(list: {}, orientation:, activation:)` | `list_attributes: {}`; horizontal, activated on focus |
| `lc_split_button(action:, toggle:, menu:)`, `lc_file_drop(input:)`, `lc_app_header(bar:)`, `lc_toggle_group_item(input:)` | `action_attributes:`, `toggle_attributes:`, `menu_attributes:`, `input_attributes:`, `bar_attributes:` |
| `lc_collapsible(summary_class:, button:)` | `summary_attributes: { class: }`; for a button look pass `class: "lc-button lc-button--secondary"` there with `indicator: :none` |
| `lc_dock` showed at every width; `dock.menu` needed `dock.nav` | `until: :sm` by default; any part alone is valid. Render the page's bottom room with the sibling `[data-slot="dock-space"]` it brings |
| `lc_app_header`: `header.brand`, `header.sticky` | `header.start`, a plain container for your own link; the header is sticky and sets `--lc-sticky-offset` |
| `lc_heading(trim:)`, `lc_text(trim:)` | removed |
| `lc_copy_button(icon_only: true)` was a squared secondary button | an icon button, ghost by default |
| `lc_search(trigger: "Search…", prompt:)`; the trigger's `aria-label` was `label:` | `trigger_label:`; `prompt:` removed; the trigger is named by its text |
| `lc_prose` had the classes `prose lc-prose` and Tailwind size utilities | `lc-prose` alone, styled by the kit; `--lc-reading-*` variables as before |

### Forms

| before | after |
| --- | --- |
| `<p role="alert" data-slot="field-error">` | no role; a hidden "Error: " prefix; announce with `form.error_summary` or `lc_error_summary` |
| `aria-disabled="true"` only greyed a control | it also blocks the default action (`import "lostcoords/ui"` installs the guard); `click` still fires |
| A button toggle group with no value selected its first item | it selects nothing; the first item is the Tab stop. Setting `data-lc-selection-value-value` moves the selection |
| `lc_select` was a bare `<select>`; `prompt:` and `include_blank:` leaked as attributes | wrapped in `span.lc-select`; both render options; `wrapper_attributes:`; `class:` goes to the control |
| `lc_input(icon:)`'s wrapper took no attributes | `wrapper_attributes:`; `hidden` lands on the wrapper |
| `aria-invalid` on `<fieldset>` | `data-invalid` |
| Rails' `div.field_with_errors` removed by a patch | left in the DOM, `display: contents` inside `.lc-form` |
| A choice row was 24px tall on touch | 44px: its padding is the label's hit area |
| `lc_emoji_picker(form:, field:, catalog_url:, popover_size:, picker_class:, trigger_class:, popover_class:)` | `lc_emoji_picker(name:, value:, label:, size:, trigger_attributes:, panel_attributes:)` or `form.emoji_picker :icon, label:`. The value is a radio of the field's name, not a hidden field, and may be blank. The engine serves the catalog: delete your route and controller for it |
| `Lostcoords::Ui::EmojiPickerHelper.kana_to_romaji`, `lc_emoji_picker_version`, `lc_emoji_picker_groups` | `Lostcoords::Ui::EmojiCatalog.kana_to_romaji`, `.version`, `.localized_groups` |
| `lc-emoji-picker:changed` with `{ value, button }` | `lc-emoji-picker:change` with `{ value }` |
| `.lc-emoji-picker__*` classes | `lc-emoji-picker`, `lc-emoji-picker-choice`, `lc-picker-panel` and `data-slot`s |

### Overlays

| before | after |
| --- | --- |
| `lc_dialog(trigger: "New project")`; a default "Open dialog" | `label: "New project"`; `trigger:` is `:button`, `:icon` or `false`; raises without a label. `trigger_variant:`, `trigger_size:`, `icon:`, `trigger_attributes:`, `wrapper_attributes:` as on `lc_menu` |
| `dialog.actions`, `title_attributes:`, `description_attributes:`, `data-dialog-size` | removed; `size:` also widens a context dialog |
| `.lc-dialog-lg`, `[data-variant]` on buttons | `.lc-dialog--lg`, `.lc-button--destructive` |
| `lc_popover(id:)` named "Open popover" | `label:` required |
| `detents: "medium large"` | `detents: %i[medium large]`, `:fit`, `:large`; two detents bring a grabber button |
| `lc_menu_option "Euro", checked: true` | `lc_menu_radio "Euro", checked: true, value: "EUR"` |
| `lc_menu_option "Pinned", checkbox: true` | `lc_menu_checkbox "Pinned", checked: false` |
| `lc_sheet(as: :div or :dialog, anchored:, surface:, popover:)` | `lc_sheet(detents:, size:)`, always a modal dialog, and it needs an accessible name; a picker uses `lc_picker_panel` |
| `lc-sheet:dismiss` | the dialog's own `close` event; `lc-sheet:exit` once it has left |
| `lc-popover:closed` | `lc-popover:close`, with `lc-popover:open`; `lc-menu` dispatches the same pair |
| `lc_confirm_sheet`, `#lc-confirm-sheet`, `[data-slot=confirm-sheet-accept]` | `lc_confirm_dialog`, `#lc-confirm`, `[data-slot=confirm-dialog-accept]`; it is an `alertdialog` |
| `lc_tooltip "Copy a link", id: "copy-tip"` | `describes: true` (the id is optional) |
| `lc_toast "Saved"` left after 4000ms, errors too | `timeout: nil`: 5 to 10 seconds by length; a destructive toast stays, with a close button; an integer overrides; `toast.action` adds a button |
| A panel was open while `[data-open]` | while `:popover-open`; a dialog while `[open]` |
| `.lc-menu__popover`, `[data-lc-menu-target="popover"]` as a style hook | `.lc-panel`, `.lc-menu`, `[data-slot="menu"]`; items are `.lc-menu-item` |
| `data-lc-menu-lift-value="false"`, `static togglesHidden`, `static closesOnOutsideClick` | removed: every panel is a top-layer popover; a host panel that its stylesheet places sets `static places = false` |
| `registerDismissable({ type:, priority:, isOpen: })`, `registerDialog(dialog, { priority:, lockScroll: })` | `{ element, close, modal }`; last opened closes first. A press outside closes a non-modal entry; `outside: false` is for a mode of the page, such as selecting rows, that only Escape ends. Register while open and unregister on close |
| `showDialog(dialog); registerDialog(dialog, options)` | `openDialog(dialog, options)`; the pair still works |
| `holdDocumentScroll()` | `holdScroll()`, which sets `html[data-lc-scroll-lock]` |
| `data-modal-scroll-lock`, `--lc-scroll-lock-y` | removed; the page no longer moves under a lock |
| `overlay:before-open`, `data-top-layer-floor` | `lc:before-open`, `data-lc-top-layer-floor` |
| `import { anchorDialog } from "lostcoords/ui/helpers/context_dialog"`, `sheetDuration` from `helpers/sheet_motion`, `helpers/menu_keys` | `helpers/dialog`; `helpers/drag`; `navigateMenu` from `helpers/roving_focus` |
| `inertOutside` from `helpers/focus`, `supportsTopLayer`, `showTopLayer`, `hideTopLayer` | removed; `showPopover`, `hidePopover` and `afterExit` from `helpers/top_layer` |
| A host picker on `CatalogPicker` rendered `lc_sheet anchored: true` with a `popover` target | it renders `lc_picker_panel` with a `panel` target; `open(opener)`, `close()` (a promise), `loadCatalog()`; loading, error and status targets are optional |
| new | `lc-menu:open` and `:close`, `lc-popover:…`, `lc-dialog:…`, `lc-menu:choose` and `:check`, `lc:modalchange`, `lc-snap-sheet` (a non-modal sheet with rests) |

### Fixed along the way

- A dialog, a sheet, a menu and a toast stack in the order they opened; Escape, Back and a press
  outside close only the top one.
- The page behind a modal no longer jumps: the lock is `overflow: hidden` with a stable scrollbar
  gutter.
- A phone sheet follows the keyboard and a rotation, keeps the caret when a field in it is tapped,
  and leaves on a shorter beat than it arrives on.
- `lc_search` closes from anywhere on its backdrop, and a failed request clears the old results and
  says so.
- The emoji picker's panel is a modal dialog at every width, announces how many emoji a search
  found, shows a spinner while its catalog loads and offers a retry when it fails.
- Every filled surface keeps an edge in forced-colours mode; a `lang="ja"` passage takes the
  Japanese font stack; every example control is a 44px touch target.
- A toast that arrives in the task a dialog closes in no longer freezes the page, and in Safari
  focus returns to the pressed control when a focusable ancestor, such as `<main tabindex="-1">`,
  took focus on the click.
- `class: nil`, `data: nil`, `aria: nil` and `style: nil`, as in `class: ("on" if on)`, add nothing
  and no longer take the component's own away. `lc_glass`, `lc_card` and the layout containers
  render an empty element when they have no block.
- The avatar ring's gap sits inside the ring, which it used to paint over.

## 0.17.1

Fixes to the 0.17.0 control set. Breaking changes are marked, each with its migration under "Upgrading".

- **A select trigger inside `lc_field` is named by the field's label** (breaking for one that passed
  `label:` there). Give the trigger the field's id (`**field`, or `menu.trigger(**field)` with the field's
  id set to the menu's `"<id>-trigger"`) and drop `label:`: the trigger reads
  `aria-labelledby="<id>-label <id>-value"`, so the accessible name is the visible label and the value,
  with no hidden prefix. `lc_field` gives its label the id `"<id>-label"`.
- **`lc_select_trigger(variant: :field)` has `lc_input`'s edge, invalid and disabled states**: the 3:1
  outline and its hover, the destructive edge and halo under `aria-invalid`, and the disabled fill. They
  share one constant, `FormHelper::FIELD_EDGE`. `active:` raises on a `:field` trigger, which holds a form
  value rather than a filter.
- **A dialog's opener has no `aria-expanded`.** `lc_select_trigger(popup: :dialog)` no longer renders
  `aria-expanded="false"`, and floating panels leave it alone on a trigger whose `aria-haspopup` is
  `"dialog"`: the dialog announces itself, and while it is modal the opener behind it can't be read. A
  `:menu` trigger keeps `aria-expanded`, which the menu keeps current.
- **`popup: :listbox` is gone** (breaking). The kit renders no listbox popup yet; a short list is
  `:menu`, a long or searchable one `:dialog`.
- **In forced-colors mode a picked filter trigger (`data-active`) takes a `Highlight` edge**, as the
  selected segment does; fills are dropped there. A new browser suite, `forced_colors`, checks select
  trigger edges, the picked trigger, the focus ring, the round checkbox and the selected segment.
- **`lc_toggle` raises on `aria-haspopup` or `aria-expanded`** (breaking). A toggle never opens anything:
  a value that opens a chooser is `lc_select_trigger`, an action that opens one is `lc_button`. The
  toggle's `aria-expanded` styles are gone, and `ButtonHelper::FILL_HOVER` is the button hover without the
  open state.
- **Catalog pickers (the emoji picker, and a host's own on `CatalogPicker`) are modal on phones.** The
  sheet takes `aria-modal="true"`, the rest of the page goes `inert`, and focus moves to the sheet;
  Escape or a pick restores the page and returns focus to the trigger. On desktop, focus leaving the
  panel closes it. The options are one `role="listbox"` of `role="option"` buttons marked
  `aria-selected`, in sections that are labelled `role="group"`s; choosing one picks it, arrows move
  without choosing. A tab that is a link points at a real section id. In the emoji picker the quick
  choices are `aria-pressed`, the trigger is marked `data-active` while it shows another emoji, and the
  tones drop `aria-current` for `aria-checked` (breaking for host CSS on `[aria-current]`). The new
  `inertOutside(element)` in `lostcoords/ui/helpers/focus` is the page hold.
- **`lc_tabs` builds ids from each panel's place** (`<id>-0-tab`, `<id>-0-panel`), so Japanese, emoji or
  punctuation labels no longer collide; the value stays in `data-value`. Duplicate values still raise.
- **Dock columns share the width equally** (`minmax(0,1fr)`), so a dock always fits its pill. A label
  too long for its cell wraps between words, hyphenates an English word that can't fit (`hyphens: auto`,
  where the browser has a dictionary), keeps Japanese words whole (`keep-all`) and breaks inside a word
  only as a last resort; it never truncates, and every cell grows to the tallest.
- **`lc_row_link` is always something to press** (breaking). Without `href:` it is a button; `as:` takes
  `:a`, `:button` or `:label` (`:div` and `:li` are gone; a list item wraps the row). `picked: true` sets
  `aria-pressed="true"` on a button and `aria-current="true"` on a link, and the fill keys off those
  instead of `data-picked`. Pass `picked: false` to the other rows of a set of buttons.
- **`lc-popover` dispatches `lc-popover:closed`** once a popover has closed, however it closed.
- **The README's install line names the current version**, and a test keeps it so.

### Upgrading

- **A select trigger in `lc_field`**: pass the field's attributes and drop `label:`, as in
  `lc_field(label: "Category", id: "category") { |field| lc_select_trigger "Food", popup: :menu, variant: :field, **field }`.
- **`popup: :listbox`**: use `:menu`.
- **`lc_toggle` with `aria-haspopup` or `aria-expanded`**: use `lc_select_trigger` for a value or
  `lc_button` for an action.
- **`lc_row_link` without `href:`** is a button now: a row that only lays out controls is a plain
  element; a row that is not interactive for some viewers renders without `lc_row_link` for them.
  `as: :div` or `as: :li`: wrap a button or link row in the `li` instead. `[data-picked]` in host CSS:
  use `[aria-pressed=true]` or `[aria-current]`.
- **Catalog picker option CSS on `[aria-current]`**: use `[aria-selected=true]`, and give the options'
  container `role="listbox"` and an `aria-label`.
- **Host code that set `aria-expanded` on a dialog's opener**: drop it.

## 0.17.0

One control set: every control that shows a value and opens a chooser is `lc_select_trigger`, chips,
select triggers and buttons share one hover, and focus, field edges, the selected segment and primary
badges meet WCAG contrast. Breaking changes are marked, each with its migration under "Upgrading".

- **`lc_select_trigger` is the value trigger** (breaking). It shows the current value and opens a
  chooser. `label:` names what the value is: the trigger's accessible name is "Currency: EUR", from a
  visually hidden prefix. `popup:` (`:menu`, `:listbox` or `:dialog`) sets `aria-haspopup`, and the
  trigger starts with `aria-expanded="false"`: `:menu` or `:listbox` for a short list in a popover,
  `:dialog` for a long or searchable list in a sheet. It raises if passed `aria-pressed` or `aria-label`. Variants:
  `:filled` (the default, a secondary-fill pill), `:field` (outlined, `rounded-xl`, 16px, for forms) and
  `:ghost` (no fill, hovers `--accent`, for a title or header menu). Filled and ghost labels are 14px /
  500. Open, a trigger keeps its hover fill, never `--primary`. `active: true` sets `data-active` for a
  picked filter, which fills with primary-soft. `icon:` adds a leading icon.
- **`lc_toggle` no longer looks pressed while `aria-expanded` is true** (breaking for a toggle that
  opened a picker; use `lc_select_trigger`). A selected chip's label is semibold, an avatar at its start
  tucks in, and it hovers with the button fill mix.
- **One hover model.** Buttons, chips and select triggers darken their own fill (the `--lc-button-bg`
  mix). Ghost buttons, ghost icon buttons, ghost select triggers and dashed chips hover `--accent`, the
  fill of a hovered row or menu item.
- **`--secondary` is gray 4 in light** (dark: halfway between 4 and 5; in a dark overlay between 5 and
  6), one step above `--accent`, so a resting chip never matches a hovered row. Cards no longer set
  `--secondary` to `--accent` (breaking for a host that relied on it).
- **The focus ring is full `--primary`, 2px, set 2px off the control** (was half-strength `--primary`
  with no offset, about 2:1). It now keeps 3:1 against the page, a card and a hovered row in both
  themes. `lc-focus-ring-inset` draws it inside, for list rows and menu items, which now show it. In
  forced-colors mode it is `Highlight`.
- **Field edges are 3:1 against the page and a card.** `--input` is gray 9 in light (#8d8d8d, was gray 7)
  and halfway between 9 and 10 in dark (#747474). That is a visibly darker outline: the edge is what
  identifies an empty field (WCAG 1.4.11). `lc_select` is `rounded-xl` like `lc_select_trigger(variant:
  :field)` (breaking: it was a pill).
- **The segmented control's track is `--lc-toggle-track`**, a tint of the text color, so it is one step
  darker than the page, a card or a sheet with no override. The selected segment takes the page fill
  and an edge in `--lc-toggle-edge`, 3:1 against the track. `--lc-track-bg` is gone (breaking).
- **Primary badges and primary-soft text use `text-primary-soft-foreground`**, the primary pulled a
  quarter toward the text color, 4.5:1 on its soft fill for a mid-tone brand primary.
- **The current nav link is marked by more than color**: a nav list's current icon turns solid, and the
  dock's current link takes an edge. Dock columns are as wide as their longest word.
- **`lc-disabled:` matches `[aria-disabled="true"]`** as well as `:disabled`, and `lc-enabled:` styles a
  control that is neither. Every kit control greys out under `aria-disabled="true"`, so a focusable
  disabled Save needs no opacity class.
- **`lc_input(variant: :filled)`**: a filled pill field, for search inside a picker.
- **`lc_checkbox(shape: :round)`**: a native round checkbox for include and select rows; forced-colors
  mode shows the system checkbox.
- **`lc_icon_button(variant: :glass, size: :lg)` is the floating action button**, with the floating shadow.
  `variant: :secondary` gives a filled icon button.
- **`lc_row_link`** (and `lc_row_link_class`) is a linked row inside a card: `--accent` hover, a
  primary-soft fill when picked (`picked: true`, `aria-current` or `aria-selected`) and an inset focus
  ring.
- **`lc_menu`'s default text trigger has a chevron**, for an action menu ("Choose a method ⌄").
- **The emoji picker's trigger declares `aria-haspopup="dialog"`.**
- **A catalog picker's section tabs may be links** (`lc_toggle_group as: :nav` with `href="#section"`): a
  tab scrolls the picker's body to its section and the page stays put.

### Upgrading

- **`lc_select_trigger`**: add `label:` and `popup:`, as in
  `lc_select_trigger "EUR", label: "Currency", popup: :menu`. Inside `menu.trigger`, its attributes
  already carry `aria-haspopup="menu"`, so pass `popup: :menu`. `variant: :outline` is now
  `variant: :field`; a trigger that relied on the old default and should still look like a field passes
  `variant: :field`. Drop `aria-pressed` and `aria-label`: the name comes from `label:` and the value.
- **A toggle used as a picker trigger** (`lc_toggle` with `aria-haspopup`): use `lc_select_trigger`.
- **`--lc-track-bg`**: delete it, and any `bg-accent` on a toggle group track. Set `--lc-toggle-track` to
  restyle the track.
- **`--secondary` in cards**: a host that set `--accent` to restyle secondary fills in cards sets
  `--secondary` instead.
- **`not-disabled:` in host classes** that copied kit strings: use `lc-enabled:`. Drop
  `aria-disabled:opacity-*` and `disabled:opacity-*` on kit controls.
- **Forms look heavier.** A host that wants lighter edges can set `--input`, and owns the contrast.

## 0.16.1

- **Dark mode is a little lighter and its text softer.** Each dark surface is a 50% OKLab mix of its
  gray step and the next one up: the page is between 1 and 2 (#151515), cards, popovers and sheets
  between 2 and 3 (#1d1d1d), accents and cards in a sheet between 3 and 4, accents in a sheet between
  4 and 5, borders between 6 and 7 (#414141) and field edges between 7 and 8. Text is step 12 mixed 15%
  toward 11 (#e5e5e5) and secondary text step 11 mixed 15% toward 12 (#bcbdbd). The near-black page
  with #eeeeee text glowed. Text stays at APCA Lc 88 or more on the page, a card and a card in a
  sheet, and secondary text at Lc 60 or more on every surface. The 12 `--lc-gray-*` steps are
  unchanged, so a host that reads a step directly gets the same color as before. Light is unchanged.
- **`lc_select_trigger(variant: :filled)`** is a select trigger with the secondary fill and no outline,
  for a compact choice in a header beside filled buttons and toggles. The default, `:outline`, still
  reads as a field.

## 0.16.0

Bigger touch targets and Japanese type set the Japanese way. Nothing needs an edit; phones and
Japanese pages look different:

- **On touch screens controls are 44, 48 and 56px** (`sm`, `md`, `lg`), up from 40, 44 and 48. Apple's
  minimum target is 44pt and Android's 48dp; the small size drove the 40px icon buttons in phone top
  bars. Section headers, list fields, nav tabs and collapsible triggers follow. With a mouse they stay
  32, 40 and 48px.
- **Japanese headings run at 1.4 with no negative tracking.** The heading roles (`text-display` to
  `text-subheading`) take it wherever `lang="ja"` is set, as does a plain `h1` to `h5` with `base.css`.
  Latin tracking squeezed kana and kanji, and 1.1 to 1.33 left a two-line heading cramped.
- **Japanese text tracks 0.02em and runs at 1.7**, as the Digital Agency's design system sets it:
  `lc_text` at the body and small sizes, `lc_prose`, and, with `base.css`, every paragraph. Labels,
  captions and other one-line UI keep their leading. English and other languages are unchanged.

## 0.15.2

- **In dark, what sits inside a dialog, sheet or popover steps up one gray.** Overlays are step 2,
  as cards are, so a card or list group inside a dialog used to vanish into it. Inside an overlay,
  `--muted` and `--card` are step 3 and `--accent` and `--secondary` step 4. Light is unchanged:
  its dialogs are white, and a canvas card keeps its hairline.

## 0.15.1

- **The emoji picker's trigger and quick choices are outlined like a field**, a `--input` border on
  whatever surface they sit on that darkens on hover, instead of a page-colored tile. The trigger
  usually sits beside a text field, which 0.15.0 outlined.

## 0.15.0

A new neutral theme, outlined fields and hairline borders. Apps that set their own colors need the
edits listed under "Upgrading"; the rest is visual.

- **One gray scale, `--lc-gray-1` to `--lc-gray-12`**, Radix gray in OKLCH for both themes. Every neutral role
  points at a step: page 1 (white in light mode), cards 2, hover and secondary buttons 3, borders 6, field
  borders 7, secondary text 11, text 12. Dark mode is Radix's dark gray step for step, and dark popovers sit a
  step above the page.
- **Fields are outlined.** Text fields, selects, text areas and the select trigger are transparent with a
  `--input` border, darker on hover, as in shadcn. `lc_input(plain: true)` rows stay borderless.
- **Pills and toggles fill with `--secondary`**, and inside a card or list row secondary buttons and pills take
  `--accent`.
- **`data-surface="canvas"` on `<html>`** gives an app a step 2 page with white cards and popovers, each card
  edged by a hairline. Dark mode is unchanged by it.
- **Borders are hairlines**: one device pixel on 2x and 3x screens, set by `--lc-hairline`. The `lc-hairline`,
  `lc-hairline-t`, `-b`, `-s` and `-e` utilities draw them as inset shadows that combine on one element and
  follow the writing direction; in forced-colors mode and print they are thin borders. Tables, description
  lists, tab bars and the table of contents use them.
- **Tables** lose the header fill: the header is medium weight over a hairline, with rules between rows, between
  bodies and above the footer.
- **A card holding an error tints its edge** (`--lc-card-edge`), and `--lc-card-edge-width` draws an edge on
  any card.

### Upgrading

- **`--input` is now the field border**, not a fill. An app that set it to a fill color sets it to a border
  color, such as its `--border` or one step darker.
- **`--card-input`, `--card-secondary`, `--lc-input-hover` and `--lc-field-bg` are gone.** Delete them. Fields
  need no in-card fill; secondary buttons and pills in a card take `--accent`, so point `--accent` at the fill
  you used for `--card-secondary`. A field hover is the `--input` border mixed with 22% `--foreground`.
- **Light mode defaults moved to the scale**: cards and muted fills are step 2 (#f9f9f9), borders step 6
  (#d9d9d9), secondary text step 11 (#646464). An app that sets these roles itself is unaffected.

## 0.14.14

Nothing needs an edit; a host that waits on a dialog's animations after `close()` before clearing up can
use `closeDialog` instead. Added:

- **`closeDialog(dialog)`** in `lostcoords/ui/helpers/dialog` closes a dialog and settles once it has left.
  In Safari `close()` now returns while the dialog is still open for its exit, so code that checked
  `dialog.open` after its animations could find it open.
- **The `lc-light-dismiss` controller** comes with every `popover: true` or `popover: "auto"` an lc builder
  renders. It closes the popover itself on a tap outside, Escape or a `popovertarget` hide, with its exit:
  Safari dropped a native popover in the frame the browser closed it.
- **`data-lc-popover-close`** on a link or button inside such a popover closes it, with its exit, so an
  in-page link in a menu needs no controller of its own.
- **`hidePopoverAfterExit(popover)`** in `lostcoords/ui/helpers/top_layer` hides a popover from your code
  with its exit.

## 0.14.13

Nothing needs an edit. Fixed:

- **Overlays animate out in Safari.** WebKit can't transition `overlay` or `display`, so a closing dialog,
  phone sheet, menu, popover or tooltip left the screen in the frame it closed; a sheet released halfway
  down vanished mid-slide. `lc-sheet` now holds a closing dialog in its exit pose (`[data-closing]`) until
  the slide or fade ends, whether `close()`, Escape, the backdrop, a swipe or a `method="dialog"` form
  closed it, and a lifted panel stays in the top layer, shown as it was, until its exit ends. Chrome keeps
  its native exit. Where the exit is held, `close` fires when it ends; `lc-sheet:exit` fires as it starts,
  and the confirm sheet answers then.
- **A sheet held still before lifting settles back.** It kept the finger's speed from before the pause,
  so a slow drag, a pause and a lift could dismiss it.
- **A released sheet carries on at the finger's speed**, shortening its slide (to 240ms at least) instead
  of always taking the full 500ms.

## 0.14.12

Needs an edit only if you import component entries one by one: `emoji-picker` now also needs `dialog`,
which holds the phone sheet. Changed:

- **The emoji picker's phone sheet is the shared `lc-sheet`.** It had its own copy with tighter corners,
  a darker backdrop and a faster slide; it now has the radius, scrim and timing of every other sheet.
- **`lc_list_field` rows are inset like the rows around them** from `sm` up (`px-inset`); they sat 4px
  further out than `lc_list_row` and the section heading.
- **`lc_icon_button_class` defaults to `shape: :circle`**, as `lc_icon_button` does, so the compact
  pager's arrows are round. Pass `shape: :square` to keep the old look.
- **The responsive nav's links and indicator are squircles from `sm` up**, like `layout: :row`. Being
  pills on phones had switched the squircle off at every width.
- **Popovers, hovercards and the emoji popover take their timing from `--lc-motion-feedback`**; they
  wrote the same 160ms as a literal.

Fixed:

- **An avatar in an `lc_avatar_stack` shows the focus ring.** The stack removed every avatar's outline,
  including the ring of one rendered as a button.

## 0.14.11

Nothing needs an edit. Changed:

- **A disabled `lc_input`, `lc_select`, `lc_textarea` or toggle pill looks disabled**: muted text and a
  not-allowed cursor, as buttons and segmented items already had. A disabled select no longer fills on hover.
- **Emoji grid buttons show the focus ring.** They marked keyboard focus with the hover fill alone.
- **The emoji picker has a set height**, on desktop and as a phone sheet. It grew when its catalog arrived
  after opening, and on desktop could jump to the other side of its trigger.
- **`lc_search` group titles use the eyebrow role**, so under `lang="ja"` they drop the mono face and
  uppercase like every other eyebrow.

Fixed:

- **Input methods.** Escape that cancels a conversion no longer closes the dialog, menu or popover around
  the field. `lc_search` shows results for text committed from an input method in Chrome, which sends no
  input event after the composition ends. In Safari, the Enter that commits a conversion no longer picks
  the first match in the emoji picker or any other catalog picker.
- **A catalog that failed to load is asked for again** on the next open; the failure was kept until a
  full page load.
- **An `lc_dialog` replaced while open releases the page.** A stream that swapped the open dialog sent no
  close event, so the page stayed scroll-locked.
- **A linked or interactive card eases its lift and fill on hover.** The transition named `transform`,
  which the lift does not use, and replaced the card's own.
- **A button-mode `lc_toggle_group` renders its `value:` selected.** The choice appeared only once the
  controller connected.
- **An `lc_fieldset` with an error turns its legend red**, as a field does its label.
- **Skin-tone options carry `aria-checked`**, so a screen reader announces the chosen one.
- **`lc_char_counter` follows a form reset**, and a tooltip dismissed with Escape shows again after
  coming back to a cached page.
- **A collapsible closes in a browser without `::details-content`**, where reading its duration threw.

## 0.14.10

Nothing needs an edit. Added:

- **Pills can scroll in one row.** `lc_toggle_group(variant: :pills, scroll: true)` keeps its pills in a
  single row that scrolls sideways, its edges fading while there is more to see; `scroll: :narrow` does
  so only while the nearest `@container` is under `@md`, and wraps above it. A pill's focus ring stays
  visible at the scroller's edge.

## 0.14.8

Nothing needs an edit. Changed:

- **An `lc_list_field` row rings while its plain input has focus.** It showed the accent fill alone, so
  these rows were the one place a focused field had no ring. The fill stays.

Fixed:

- **A lifted panel moves in the frame it grows in.** A panel that outgrew the viewport as its content
  loaded, such as the emoji picker when its catalog arrives, was painted once at the old spot before
  flipping to the other side of its trigger.

## 0.14.7

Nothing needs an edit. Fixed:

- **Focus also returns when the host removes the dialog as it closes.** Such a caller unregisters before
  the `close` event arrives, which is where 0.14.6 returned focus, so Safari still left it on the page.
  Focus now settles when a closed dialog is unregistered.

## 0.14.6

Nothing needs an edit. Fixed:

- **Focus returns to the pressed control in Safari.** Safari on a Mac doesn't focus a button or link on
  click, so the browser had nothing to hand focus back to when a dialog closed and it fell to the page.
  `registerDialog` now remembers what was pressed and returns focus there when closing leaves it nowhere.
- **`showContextDialog` opens through `showDialog`**, so a dialog anchored to a menu takes focus itself, as
  every other dialog does, instead of ringing its first control. The confirm sheet no longer repeats the
  step.

## 0.14.5

One edit, only for a host that skips `base.css`:

- **The focus ring is drawn in one place, `lc-focus-ring`.** Fields and the emoji picker's search drew their
  own copy as a box shadow, and a linked list row drew a third with a different offset. They now take the
  shared ring: `base.css` applies it to whatever holds keyboard focus, and the list row applies the same
  utility while its link has focus. A host with its own base styles gets its own focus style on fields; to
  keep the library's, add `:is(input, textarea, select):focus-visible { @apply lc-focus-ring; }`.

Faster:

- **The emoji catalog loads when someone reaches for the picker** (pointer, touch or focus), not with every
  page that has one. It is every emoji there is, about 900KB of markup; opening the picker waits for the
  same request.

## 0.14.4

Nothing needs an edit. Focus behaves more like the platform:

- **Returned focus shows its ring only for keyboard users.** Browsers ring whatever is focused after a key
  press, and Escape, Enter in a field and typing are key presses, so a dialog opened with the mouse and
  closed with Escape left a ring on its button. Focus that comes back from a closed dialog, sheet, menu,
  popover or search now shows the ring only after Tab or an arrow key moved focus. A controller that moves
  focus back itself calls the new **`settleFocus()`** from `lostcoords/ui/helpers/focus`.
- **A panel closed from inside returns focus to what opened it.** Choosing a menu item or an emoji left
  focus on a hidden element, so it fell to the page.
- **The emoji picker's search halo reads `--ring`** like every other field, not a `--focus-halo` variable
  the library never defined.

## 0.14.3

Nothing needs an edit, and one look changes:

- **An unchecked switch has a visible track on any surface.** It drew its track with `--input`, so on a host
  whose cards share the field fill it showed only its thumb. The track is now `--lc-switch-track`, a
  translucent foreground tint that shows on the page, a card or any other fill, in both themes. Set it to
  restyle the track; checked switches still fill with `--primary`.

## 0.14.2

Nothing needs an edit unless you override the disabled look, and one look changes:

- **A disabled control marked `aria-busy="true"` keeps its enabled look.** It still can't be pressed and gives
  no hover or press feedback; only its cursor, `progress`, tells. Render a control that waits for its script
  this way and it no longer flashes grey for the moment before the script turns it on. Buttons, icon buttons,
  select and menu triggers, menu options, toggle group items, switches and choice rows all follow it. A
  native checkbox or radio still greys, as the browser draws it. The loading button
  (`lc_button disabled: true, aria: { busy: true }`) now keeps its colours beside its spinner.
- **`lc-disabled:` and `lc-pending:` style your own controls the same way.** `lc-disabled:` matches a disabled
  control that is not busy, `lc-pending:` one that is, and both compose, as in `has-lc-disabled:opacity-60`. The
  helpers use `lc-disabled:` where they used `disabled:`, so a `class:` override of the disabled look is now
  written `lc-disabled:`.

## 0.14.1

Two phone fixes, with nothing to edit:

- **The `lc_search` trigger is a plain icon button on phones**, with no fill until it is hovered, so it
  matches the icon buttons beside it in a bar. From `sm` up it is the same filled pill.
- **`lc_confirm_sheet` has the ✕ on phones**, at the top start like every other sheet, with the message
  centred in the title bar. It cancels, as Cancel does. Its label is `lostcoords.ui.confirm.close`.

## 0.14.0

Phone sheets have one look. One option to drop, and the rest needs no edit:

- **Every phone sheet spans the screen's width and sits on its bottom edge**, with round top corners and no
  grabber. Before, a sheet shorter than the large detent floated inset as a card with a grabber on top.
  `detents: "fit"` (the default) is now a half sheet at its content's height, up to the large detent;
  `"large"` fills the screen; `"medium large"` drags between the two. A swipe down still dismisses.
- **`lc_dialog` on phones has the sheet's title bar**: the ✕ at the start, 44px on a muted circle, the title
  centred and the description centred under it. The bar stays pinned while the body scrolls. From `sm` up the
  dialog is unchanged.
- **`sheet.close(label, **attributes)` is that ✕ for a sheet with a header of its own.** Put it in
  `sheet.header`; from `sm` up it is a plain icon button that the caller places.
- **`lc_sheet` no longer takes `handle:`**, and the `handle` target is gone from `lc-sheet`. Remove
  `handle: true` and any `data-lc-sheet-target="handle"` element. A mouse still drags a sheet by its top 28px.
- **The page no longer shrinks back behind a large sheet.** It stays in place under the sheet's backdrop.
  `html[data-lc-sheet-page]` and the `--lc-sheet-page-*` variables are gone, and so are `--lc-sheet-p` and
  `--lc-sheet-inset`.
- **`lc_confirm_sheet` and the emoji picker lose their grabber room** on phones.

## 0.13.0

Two renames to make, and the rest needs no edit:

- **`tag:` is `as:` on `lc_list_group`, `lc_list_row`, `lc_list_field`, `lc_list_item` and `lc_sheet`**, as on
  every other builder that picks its element. Before: `lc_sheet tag: :dialog`, `lc_list_row "Alerts", tag: :label`.
  After: `lc_sheet as: :dialog`, `lc_list_row "Alerts", as: :label`. A leftover `tag:` no longer picks the element:
  it renders as a `tag` attribute, so search your views for it.
- **`lc_dialog_class` takes `kind:` as a keyword**, like every other class helper. Before:
  `lc_dialog_class(:context)`. After: `lc_dialog_class(kind: :context)`.

Changed:

- **A split button's toggle runs your actions before the menu's.** `toggle: { data: { action: … } }` now comes
  first in `data-action`, as `trigger_attributes:` does on `lc_menu`. `lc_split_button` renders through the same
  code as `lc_menu`, so the two cannot drift.

Fixed:

- **A menu in a row that a Turbo morph reordered no longer breaks the next visit.** The morph moves a menu's
  trigger and panel, which carry ids, into the row that takes its place and removes the emptied host. That
  host's `lc-menu` failed to disconnect and left listeners behind, and the next visit threw
  `Missing target element "popover" for "lc-menu" controller` once per orphaned menu. `FloatingPanel` now
  listens to the document only while its panel is open, and no teardown reads a target; a subclass's
  `disconnect` should not read one either.
- **A trigger that a morph replaces keeps its arrow keys.** `lc-menu` hears keys on its host, not on the
  trigger and panel it found when it connected.
- **Menus, popovers, dialogs, phone sheets and linked cards stay put under reduced motion.** They still fade, but
  no longer slide, grow or lift. Before, only the document reset in `base.css` shortened these, so a host that
  skips `base.css` kept the movement.

New options:

- **`lc_menu` and `lc_popover` take the same options.** `lc_menu` gains `trigger_variant:`, `lc_popover` gains
  `side:` and `trigger_size:`, and `trigger_size:` now also sizes a text trigger.

Faster:

- **`lc_tw` keeps one class merger for the process** instead of one per view, so a class list merged in one
  request is a cache hit in the next.

## 0.12.2

Nothing needs an edit. Fixed:

- **Back no longer brings a dialog back half open.** Turbo snapshots a page with its open dialogs, and
  restoring one kept the `open` attribute without the top layer: no backdrop, focus trap or Escape, and the
  page stayed pinned by the scroll lock. A dialog joined through `registerDialog` now comes back closed and
  the page unpinned; a controller that reopens its dialog on connect shows it as a real modal again.

## 0.12.1

Nothing needs an edit. Changed:

- **A dialog opens with focus on itself.** `lc-dialog` and the new **`showDialog(dialog)`** helper in
  `lostcoords/ui/helpers/dialog` focus the dialog rather than its first control, so the close button no longer
  shows the focus ring after a tap and a first field no longer raises the keyboard. A control marked
  `autofocus` still takes focus.
- **The focus halo skips dialogs**, including ones with a `tabindex`.

New option:

- **`lc_section(header: :from_sm)` hides the heading row on phones**, for a section whose content explains
  itself on a small screen, such as a balance card. Screen readers still get the heading; its actions are hidden.

## 0.12.0

One edit, and some components look different:

- **`lc_menu_option` takes `form_attributes:` for the form `method:` builds.** Before: `form:` set that
  form's attributes. After: `form:` is the option button's own HTML `form` attribute, so an option can submit a
  form elsewhere on the page (`type: "submit", form: "profile-form"`). Rename `form:` to `form_attributes:`
  wherever an option passes it alongside `method:`.
- **A small icon button draws an 18px icon**, up from 16px; `icon_size:` picks another.
- **`lc_button_to` and `lc_icon_button_to` wrap their button in a `contents` form**, so the button sits in a
  flex or grid row as if the form weren't there. A caller's `form: { class: }` still merges over it. A
  margin or alignment class that was on the form belongs on the button now.
- **`lc_list_group` rounds its first and last visible child**, whatever it is, instead of each row rounding
  itself. Non-row children and hidden rows need no corner classes.
- **`lc_card(padding: :none)` drops the border and clips its children** to its corners, so rows reach the
  edge without negative margins.
- **A dialog's body no longer shrinks its children**, so a long body scrolls instead of squashing buttons.
- **The choice card uses the global focus halo** instead of its own outline.

New components and options, moved from apps that built them by hand:

- **`lc_avatar_badge`** puts an icon badge on an avatar's corner: a decorative mark, a button or a file label.
- **`lc_file_drop`** (and `form.file_drop`) is a dashed drop zone around a file input.
- **`lc_list_row(choice: :radio, name:, value:, checked:)`** is a selectable row with a trailing check.
- **`lc_toggle_group(layout: :inline | :stacked | :adaptive, scroll:)`** and
  **`lc_toggle_group_item(icon:, icon_only:)`**: icons in segmented controls, stacked over their labels on
  narrow groups, and a scrolling track with faded edges.
- **`lc_menu(side: :top, trigger_size:)`** opens upward and sizes its trigger; `lc_popover_class` and
  `lc_menu_popover_class` take `side:` too.
- **`lc_icon_button(icon_size:)`** and the **`:inset` variant**, a page-coloured fill for buttons inside a card.
- **`lc_avatar_stack(size:, overlap:)`**, **`lc_emoji_picker(popover_size:)`**, **`lc_input(icon:)`**,
  **`lc_sheet(surface: :glass)`** with pinned `sheet.header` and `sheet.footer` parts, and
  **`lc_heading(as:)`**.
- **`registerDialog` takes `priority:` and `restoreFocus:`**, so a host dialog no longer registers with the
  dismiss stack directly. A click on the dialog's own padding no longer closes it.

## 0.11.0

Nothing needs an edit. New:

- **`lc_hovercard` previews what a link points to**, such as a profile card over a name, with the
  `lc-hovercard` controller, in the `components` entry. It opens on hover or keyboard focus, takes its card
  as `content:` or loads it lazily from `src:`, and keeps the card out of the accessibility tree as a
  preview of the linked page.

## 0.10.0

Nothing needs an edit, but toggles look different:

- **A selected toggle pill fills solid.** Before: a pressed, checked or current `lc_toggle` (and a
  `variant: :pills` toggle group item) had a soft primary fill, a primary edge and primary ink. After: it
  fills with `--primary` and `--primary-foreground` ink over a transparent border, so selecting never shifts
  its edge. A host that restyled the soft state for contrast can drop that override.
- **A segmented toggle group slides one indicator.** Items stretch to share the track, and their corners are
  concentric with it. Where the browser supports anchor positioning, the current item's surface is one
  indicator that slides from item to item, whichever state marks it (`aria-current`, `aria-selected`,
  `aria-checked`, `aria-pressed`, a checked radio or `active:`); elsewhere each current item paints its own,
  as before. Items carry `lc-toggle-group-item`, and the track `lc-toggle-group`.

New components and options, moved from apps that built them by hand:

- **`lc_tab_bar` is a row of links styled as underlined tabs.** The current tab is bold with a rounded
  underline in `--lc-tab-bar-indicator`; `count:` adds a muted number and `fill: true` shares the row. Unlike
  `lc_tabs`, each tab is a link to its own URL.
- **`lc_sidebar` is a sticky app sidebar that folds to an icon rail**, with the `lc-sidebar` controller, in the
  `shell` entry. It keeps the reader's choice in a cookie the helper reads back, starts as a rail below
  `rail_below:` unless expanded, and yields `sidebar.header` (with the toggle), `sidebar.body`, `sidebar.footer`
  and `sidebar.account`, a row that opens an `lc_menu`. The `lc-rail:` variant styles your own content on the
  rail, and `--lc-sidebar-indicator` paints the current link's bar. If you built a sidebar with a rail variant
  and a cookie of your own, you can replace it and delete its stylesheet rules and controller.
- **`lc_stats` and `lc_stat` show headline numbers** in a description list, in a line or as tiles.
- **`lc_char_counter` is the character ring X shows under a post**, with the `lc-char-counter` controller. It
  counts a field, or takes a count you supply for weighted characters.
- **`lc_time` renders the short relative time X shows**, "12m", "4h", "4 Nov", with the full date as its title.
- **`lc_split` and `lc_columns` lay out a main column beside an aside and balanced columns of groups**, with
  `lc_split_class` and `lc_columns_class` for markup you render yourself.
- **`lc_empty_state` takes `title:`, `text:`, `icon:`, `level:` and `card:`** to lay out the usual empty state;
  the block form still works.
- **`lc_toggle` takes `icon:`, `icon_only:` and `tooltip:`.** `icon_only: true` makes a square toggle of just the
  icon whose label stays as its accessible name.

## 0.9.1

Nothing needs an edit:

- **Opening a dialog, sheet or menu no longer shifts the page.** The scroll lock pins the body at the width
  it had before locking, so the page keeps its width when the scrollbar disappears.

## 0.9.0

The gem is Rails-only. It loads through its Rails engine, and the standalone ActionView mode is gone:

- **`require "lostcoords/ui/action_view"` and `require "lostcoords/ui/rails"` are removed.** Use
  `require "lostcoords/ui"`, or let Bundler require the gem. Both load the engine.
- **`Lostcoords::Ui.view_paths`, `Lostcoords::Ui.load_translations!` and `Lostcoords::Ui.root` are removed.**
  The engine adds the gem's views and translations to the host's lookup paths. Use
  `Lostcoords::Ui::Engine.root` to locate the gem's files.
- **Components no longer call a private `lc_locale`.** They translate with `I18n.locale`. Set the locale
  through Rails, for example with `I18n.with_locale` in a controller `around_action`.
- **The gem depends on `railties` instead of `activesupport`.** An app outside Rails moves to a Rails
  application and the engine's asset setup above.

Rails apps that load the gem through Bundler need no edits.

New components and options:

- **`lc_toc` is an "On this page" list that follows the reader.** It marks the section scrolled to with
  `aria-current="location"` and slides an indicator to it. Pass links with `toc.link "Usage", "#usage"`, or
  rendered HTML with `lc_toc(headings: html)` to list its `h2` and `h3` that carry an id.
- **Headings and sections can link to themselves.** `lc_heading "Usage", id: "usage", anchor: true` and
  `lc_section title: "Usage", id: "usage", anchor: true` wrap the title in a link with a `#` mark on hover.
  `anchor: "section-id"` links a heading to an element around it. `lc_prose(anchors: true)` does the same for
  rendered Markdown, whose headings Kiln gives ids.
- **Anchored targets clear sticky chrome.** `.lc-anchor-target` sets a scroll margin of `--lc-sticky-offset`,
  which `lc_app_header` sets to `5rem` while it renders. Override the property if your header is taller.
- **`lc_app_header`, `lc_docs_shell` and `lc_dock` move from the Blocks examples into the gem**, in the new
  `shell` stylesheet entry, with the `lc-app-header` and `lc-dock` controllers. `lc_app_header` yields
  `header.brand`, `header.nav` and `header.actions`. `lc_docs_shell(navigation:, contents:)` lays out a sidebar,
  the page and an `lc_toc`. `lc_dock` yields `dock.nav` and `dock.menu`, reserves its height at the end of the
  page and hides while the on-screen keyboard is open. If you copied the Application header, Documentation
  layout or Mobile navigation block, you can replace the copy with the helper and delete its stylesheet and
  controller.

## 0.8.2

Nothing needs an edit. New options, and one change you may see:

- **`lc_emoji_picker` takes `picker_class:`, `trigger_class:` and `popover_class:`.** The gem leaves the desktop
  popover unpainted so the host can match its own floating surfaces; until now that meant rendering the
  `lostcoords/ui/components/emoji_picker` partial directly. Pass the classes to the helper instead.
- **A dialog slides to a new width.** `.lc-dialog` transitions `inline-size`, so a dialog that widens, such as
  one opening a side panel, animates instead of jumping. A host that restated the dialog's `transition` only to
  add `inline-size` can delete that rule.
- **`lc-scroll-keeper` keeps a scroll container's position.** Put `data-controller="lc-scroll-keeper"` on a
  sidebar that every page renders again; it restores its scroll across Turbo visits and reloads.
- **`lc_nav_list` keeps the server's current link after a back visit.** Before: a page restored from Turbo's
  cache showed the link clicked before leaving as current. After: it shows the one the server marked.

## 0.8.1

Nothing needs an edit, but these look different:

- **A secondary destructive button has a soft destructive fill.** Before: `variant: :secondary, tone: :destructive`
  kept the neutral secondary fill with destructive ink. After: it fills with the same soft destructive mix a
  destructive ghost button shows on hover, so the tones read solid, soft, then ink only.
- **Toggles style `aria-checked`.** An `lc_toggle_class` element with `aria-checked="true"` now looks pressed, so
  toggle pills can be the radios of a `variant: :pills` toggle group.
- **A toggle's fill follows `--lc-field-bg`.** Before: `lc_toggle` always filled with `--input`. After: it reads
  `--lc-field-bg` like fields and the select trigger, so on a card or list row it takes `--card-input`.
- **The emoji picker's skin-tone menu opens downward.** Before: it opened above its toggle, which sits in the
  picker's top row, so it escaped the picker. After: it opens below the toggle, inside the picker.
- **A card's destructive edge ignores its closed menus.** Before: a destructive option in a menu or popover
  inside a card (a row's "Remove") tinted the card's edge. After: only the card's own controls and invalid
  fields do.

## Upgrading from 0.7

Everything else in 0.8 is additive. These changes need edits in an app built on 0.7:

- **A named `lc_toggle_group` renders native radios.** Before: `lc_toggle_group(name:)` rendered radio
  buttons, a hidden input and the `lc-selection` controller. After: each item is a `label` around an
  `input type=radio` with that name, so listen for the inputs' `change` instead of `lc-selection:change`, and
  mark the selected item with `checked:` or the group's `value:` instead of `selected:`. A group without
  `name:` keeps the radio buttons and `lc-selection:change`; it no longer has an `input` target.
- **`lc_sheet_data` is gone.** Before: `tag.dialog data: lc_sheet_data({ controller: "picker" }, detents: "large")`.
  After: `lc_sheet as: :dialog, detents: "large", data: { controller: "picker" }`. `lc_sheet` also renders
  non-dialog sheets, so drop any hand-written `data-controller="lc-sheet"` and handle element too.
- **The `lc-confirm-dialog` controller is gone.** Before: a pre-rendered confirm `<dialog>` wired to
  `lc-confirm-dialog`. After: render `lc_confirm_sheet` once in the layout and put `data-turbo-confirm` on
  the form, with `data-turbo-confirm-description`, `data-turbo-confirm-accept` and
  `data-turbo-confirm-tone` for its description, label and tone.
- **A modal `lc_dialog` is 32rem wide on desktop.** Before: `min(92vw, 31rem)`. After: `size: :md`,
  `min(32rem, 100vw - 2rem)`. Pass `size: :sm` (24rem) for a narrower dialog, or set `--lc-dialog-width`.
- **`lc_dialog` puts your content in a body slot.** Before: the block rendered straight after the header
  inside `[data-slot=dialog-content]`. After: it renders inside `[data-slot=dialog-body]`, which scrolls on
  desktop, and the close button sits in `[data-slot=dialog-actions]`. Update CSS that selects children of
  `dialog-content`.
- **A swiped-away popover sheet hides itself.** Before: `lc-sheet:dismiss` only notified listeners on a
  non-dialog sheet. After: an open `[popover]` sheet hides unless a listener calls `preventDefault()`.
- **An unpadded `lc_card` no longer gaps its children.** Before: `lc_card(padding: :none)` stacked its
  children `--lc-inset` apart. After: they meet edge to edge, as rows and empty states in an unpadded card
  expect. Pass `class: "gap-inset"` to keep the old spacing.
- **`lc_text(size: :label)` is semibold.** Before: weight 500. After: 600, the same as a field label, so
  one label role serves both. Add `class: "font-medium"` where the lighter weight was intended.
