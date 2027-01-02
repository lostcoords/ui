# Changelog

Every release, newest first. Each opens with an Upgrade checklist of what an app has to change.
Releases before 0.22.0 are in [CHANGELOG-archive.md](CHANGELOG-archive.md).

## 0.34.0

### Upgrade

- Update the gem or npm package to 0.34.0, rebuild assets and refresh the app's AGENTS.md with `bin/rails g lostcoords_ui:agents` or `bunx lc-check --agents`.
- Remove `motion:long_duration:`, `motion:literal_duration:`, `motion:hover_fade_in:`, `motion:linear:` and `motion:ease_in:` entries from `config.lostcoords_ui.allow` or `lc-check.config.ts`. The checker reports these entries as stale.
- Review `lc_list_group variant: :plain` and `lc_description_list` in Rails, and `LcListGroup variant="plain"` and `LcDescriptionList` in TSX. To restore row dividers, add `lc-hairline-t` to each row after the first.

### Changes

- The Interface design and Motion guides give apps control over visual design, animation timing and easing. The motion checker still flags missing reduced-motion handling, forced animation durations and guessed height caps.
- Button gradients set through `--lc-button-bg` stay visible on hover, press and while the button is open (LCUI-241).
- Plain list groups and description lists omit row dividers by default.

## 0.33.0

### Upgrade

- Update the gem or npm package to 0.33.0, rebuild assets and refresh the app's AGENTS.md with `bin/rails g lostcoords_ui:agents` or `bunx lc-check --agents`. All published component names remain available.
- Find toggles that need a resting tint and set `variant: :filled` in Rails or `variant="filled"` in TSX. The default is now `outline`. On outlined choices `--lc-pill-bg` controls the hover fill.
- Check filter groups for custom borders, checkmarks and padding. Remove overrides that duplicate the new defaults and check long labels at phone width.

### Changes

- [Sidebar](doc/components/sidebar.md) (`lc_sidebar` / `LcSidebar`) gives space back to the workspace as it collapses. Mark a button on each side with `data-lc-sidebar-toggle` for keyboard focus handoff and expanded state.
- Below `md`, Sidebar moves the same panel into a start-edge sheet. Escape returns focus to the opener. Set `drawer: false` to stay inline. The [review queue example](doc/components/sidebar.md#examples) shows independently scrolling content.
- Nav lists keep the current link when a panel moves. Restoring a cached page still restores its original link.
- Toggles and checkbox and radio chips use a quieter outline. Selected text choices show a check without shifting their neighbours. Long labels wrap and forced colours keep the selection visible.
- The docs derive part names and signatures from the component specs and show the signature in the chosen language.
- The docs navigation, component index and search share a single list of component pages. Guide pages no longer need a controller action to prepare their menus.
- The generator renders the shared Markdown once and updates the README install version for stable releases.

## 0.32.2

### Upgrade

- Update the gem or npm package to 0.32.2, rebuild assets and refresh the app's AGENTS.md with `bin/rails g lostcoords_ui:agents` or `bunx lc-check --agents`. No API replacements are required.
- If you skipped 0.32.1, follow its checklist below for the fix that keeps overlays open during live updates.

### Changes

- Lazy frames accept `link_rel:` in Rails and `linkRel` in JSX to set the fallback link's `rel` attribute.
- Horizontal section tabs highlight the first tab above the first heading and keep tracking the current section when the sticky row changes height.

## 0.32.1

### Upgrade

- Update the gem or npm package to 0.32.1, rebuild assets and refresh the app’s AGENTS.md with `bin/rails g lostcoords_ui:agents` or `bunx lc-check --agents`. No API replacements are required.
- Find workarounds that hold back a morphing page refresh while a menu, popover, combobox or search is open → remove them. Open one, send a live update and check that it stays open.

### Changes

- Menus, popovers, comboboxes, search and remote dialogs stay open, with what was typed, when a live update morphs the page. They closed before, with Turbo and with htmx.

## 0.32.0

### Upgrade

- Update the gem or npm package to 0.32.0, rebuild assets and refresh the app’s AGENTS.md with `bin/rails g lostcoords_ui:agents` or `bunx lc-check --agents`. No API replacements are required.
- Find radio styles that override `:indeterminate` to hide the mark or background in unanswered groups → remove those workarounds. Check initial state, selection and reset. Keep mixed checkbox styles.

### Changes

- Unanswered radio groups now look empty. A mixed checkbox still displays its mark.
- Short phone sheets start returning when editing ends, even if Safari reports the viewport change late. Tapping back into the field interrupts the return.
- The design guide explains where spacing alone groups choices and where a fine divider helps readers follow a dense row.
- The exploration checklist now covers the original row, counts and totals after a successful action.
- The docs homepage keeps all 18 examples with fewer elements and tighter page budgets.
- Sheet drag tests now compare the sheet position with each delivered touch move, including a pause before scrolling starts.

## 0.31.0

### Upgrade

- Find installations on 0.30.x → update the gem or npm package to 0.31.0, rebuild assets and refresh the app’s AGENTS.md with `bin/rails g lostcoords_ui:agents` or `bunx lc-check --agents`. Apps on 0.29 should also follow the 0.30 checklist.
- Find overrides of `--lc-gray-1` and `--lc-gray-12` used to brand actions → set `--primary` and `--primary-foreground` directly. For custom dark borders previously driven by steps 6 and 7, set `--border`. Check both themes, including dialogs and selected navigation.
- Find `--lc-field-fill: var(--background)` on the root → remove that redundant declaration. Keep intentional scoped overrides. Review `--lc-field-edge` separately.
- Find outlined fields on cards and tinted surfaces → review the new edge in both themes. To keep a soft rectangle, set `--lc-field-edge: transparent` and `--lc-field-fill: color-mix(in oklab, var(--foreground) 6%, transparent)` on the field or its form. Filled and plain remain available.
- Find custom remove buttons around `search-recent` links → remove the extra wrappers, storage edits and focus handlers. Keep each existing history key. Use the kit’s `search-history-remove` button and test the last removal.
- Find full-row buttons against dividers → add `lc-button-row` to the button to keep the hover and press inside its row. Keep links for navigation. No API renames are required.

### Changes

- Light mode uses dark ink on white. Dark mode uses soft white on graphite and lifts nested surfaces inside dialogs and popovers.
- Outlined fields share a visible edge and background across native inputs, grouped controls and selects.
- The opt-in `lc-button-row` utility keeps neighboring actions stationary and separates their touch targets. It ships even when Tailwind source scanning is disabled.
- Search lets people remove a single recent query or destination, keeps other tabs’ newer choices and returns focus to a neighboring remove button or the field.
- Search still works when the browser denies access to local storage.
- The migration brief includes a repeatable comparison of app CSS, identity, density and keyboard recovery.
- Segmented controls respect custom selection colours and shadows with motion enabled or reduced.
- Modal backdrops cover the scrollbar gutter while the content behind them keeps its width.
- The development JSX runtime preserves single children, including zero and null, and supports elements without children.
- A fresh sidebar waits for initial layout before revealing the current link. Vertical navigation skips horizontal scroll measurements.
- The interface design guide shows how to group related information, place icons and totals, and check row states across widths.

## 0.30.0

### Upgrade

- Find installations on 0.29.x → update the gem or npm package to 0.30.0, rebuild assets and regenerate the app’s AGENTS.md block with `bin/rails g lostcoords_ui:agents` or `bunx lc-check --agents`.
- Find bare h1–h5 and inline code relying on global styling → style them in the app or import `../builds/tailwind/lostcoords_ui_document.css` (Rails) or `@lostcoords/ui/css/document.css` (npm) after the kit. Use prose for an article or `lc-inline-code` for a single token.
- Find app-owned buttons, native dialogs and popovers that relied on kit resets → check their background, text colour, pointer and visible keyboard focus. Style these elements in the app where needed. The document import restores typography only.
- Find utilities that hide or restate the kit focus outline, such as `focus:outline-none` or `outline-transparent` → remove them and check the focus ring with the keyboard. Both checkers report `focus_restated`.
- Find ejected Rails helpers, stylesheets and controllers → compare them with the installed files under `bundle info --path lostcoords-ui`. Merge relevant fixes, especially in `lc_sheet_controller.js`, preserving app changes.
- Find light borders customised through `--lc-gray-6` → set `--border` directly in the light theme.
- Find `hand_rolled_stack`, `spacing_step` and `look_class` in check rules and allowlists → remove those entries. Keep existing layout helpers wherever they work.
- Find `lostcoords_ui:fix[spacing_step]` or `Lostcoords::Ui::ViewFix` → remove the spacing rewrite. Apps choose their spacing.
- Find `lc-check` outside the default app/ tree → pass `--include` for each source glob or set `include` in lc-check.config.ts. Explicit globs replace the default. Empty scans fail.

### Changes

- Carousel buttons and arrow keys keep the latest selection when an earlier scroll ends late. Swiping still takes over (LCUI-216).
- Page budget failures report the slowest scripts even when Chromium returns a read-only list of timings (LCUI-213).
- Both packages include the migration brief (`UPGRADING.md`) and this changelog.
- Compose local components in ordinary HTML and CSS. Both view checkers accept grid, flex, numeric spacing and styling utilities on public roots. Focus, state and private markup checks still apply.
- Import the smaller `lostcoords_ui_controls.css` or `@lostcoords/ui/css/controls.css` entry for forms and buttons. Use the full entry for overlays and navigation.
- The app chooses the appearance of ordinary headings and inline code. A separate document import restores the shared defaults.
- The design guide and agent instructions distinguish fixes from redesigns. Test the layout with difficult records early, then check the details and keyboard path on desktop and short phones (LCUI-205). The guide covers record titles, repeated category labels and filter placement.
- Light mode uses neutral gray text, surfaces and borders on white. Dark mode and the default primary and status colours stay the same (LCUI-205).
- Use `lc_list_group variant: :activity` or `<LcListGroup variant="activity">` for a history with optional artwork, metadata and actions.
- The development gallery pairs a custom schedule with shared Details dialogs.
- The TypeScript CLI counts supported files after exclusions, normalizes overlapping globs and reports an empty scan.
- Busy buttons hide restyled labels under their spinner. A native dialog with an app-owned slot keeps its own surface and focus indicator.
- The controls entry includes the request toast region and respects Rails stylesheet ejections. The htmx setup guide covers the initial document as well as swaps.
- Dialogs stay open when a `method="dialog"` form cancels submission, so the app can focus the field that needs correction (LCUI-203).
- Mark the parts of a dialog that change with `data-lc-dialog-step` to review an action in place. Back or Escape returns to the original details and button. Opening a separate modal on a phone covers the previous sheet until dismissal (LCUI-206).

## 0.29.2

### Upgrade

- Update `lostcoords-ui` or `@lostcoords/ui` to 0.29.2. Existing apps need no markup changes.

### Changes

- Use `dock_until` or `dockUntil` on a vertical navigation list with a fill indicator and ungrouped links. The same links become a bottom dock on phones and keep keyboard focus on resize.
- The image examples show a photo card with overlapping artwork, a missing photo, and named cover and avatar choices with native keyboard selection and reset.
- The share example reports a pending copy result once if the dialog closes. A failed copy offers a retry on the page.
- List fields without icons keep their labels above the control on narrow screens.
- The expense editor examples keep the amount and payer through canceled searches and show how to correct an invalid amount.
- Set `data-lc-leaving="local"` on a row in a motion-enabled list to animate a local removal. The app owns removal and Undo.
- The split editor example preserves newer edits when an earlier save fails and restores a removed person in place with Undo.
- The reminder example preserves a draft time while reminders are off and excludes it from validation and submission.
- The review skill includes an optional comparison of two recordings with worked examples for payer search and copy feedback.
- The Ruby and JavaScript page work checks count each sampled frame once, even when a script triggers several style recalculations. The performance limits are unchanged.

## 0.29.1

### Upgrade

- Update `lostcoords-ui` or `@lostcoords/ui` to 0.29.1 and regenerate the kit’s `AGENTS.md` block. Existing layouts need no migration.

### Changes

- Use `lc_page` or `LcPage` for directory, article, settings and dashboard layouts with a shared header. Dashboard panels fill the available columns.
- Choose functional, expressive or brand heading type independently of heading level and size.
- Use `lc-feedback-quiet`, `lc-feedback-standard` or `lc-feedback-elevated` on linked cards and rows. Secondary controls stay independent.
- Compare sibling pages with `assert_lc_shared_layout` or `assertSharedLayout`. The default check compares the visible header’s top and side edges.
- Generate a development gallery with `bin/rails g lostcoords_ui:gallery` or `bunx lc-check --gallery`. The workshop directory and detail examples share a header. Rerunning keeps local edits.
- Selective CSS builds resolve feedback utilities to their defining stylesheet. The bundled guides include the linked card and dashboard examples.
- Narrow rating fields wrap without clipping, code tabs and their copy button have 44px of touch clearance, and flush buttons keep their focus outline during hover.
- The grouped fields example submits one payer after a click, keyboard selection or reset (LCUI-192).
- Rolling amounts keep their units aligned when a digit disappears, even if a second update interrupts the first (LCUI-193).

## 0.29.0

### Upgrade

- Update `lostcoords-ui` or `@lostcoords/ui` to 0.29.0 and regenerate the kit's `AGENTS.md` block.
- Review each `lc_form_with` and `<LcFormWith>` given attributes beside `id`, `class`, `data`, `aria` and `style`: they used to be dropped and now reach the `<form>`, so an `hx-post`, `title` or `target` given there now acts.
- On a TSX component, find `hx-vals={{ … }}` (or `hx-headers`, `hx-config` given an object) and replace it with `hx-vals={JSON.stringify({ … })}`. An object no longer type-checks; it type-checked before, but rendering one threw.
- On a TSX component, find a bare `hx-disable` (or `hx-disable={true}`) and replace it with `hx-ignore`, which turns htmx off for the element and its children. `hx-disable` now takes a string only: in htmx 4 it is the selector of the elements to disable during the request (htmx 2's `hx-disabled-elt`).
- Find a number given to an `hx-*` attribute and replace it with a string, and `hx-preserve={false}` (or another htmx flag) with no attribute: a flag takes only `true`, since htmx reads it by its presence.
- Find a props object that holds an `hx-*` name htmx 4 doesn't read, such as an extension's, and merge that name into `HtmxAttributes` (`declare module "@lostcoords/ui/jsx"`). A swap style of an extension goes in `HtmxSwapStyles`.
- Remove declarations that narrow a built-in attribute such as `"hx-get"?: Path` in `HtmxAttributes`. Type the route in your app before passing it to the component.
- Keep `connectHost` and `connectLocale` until tsf supports App plugins. When switching, pass your host getter and translation overrides to `lostcoordsUi({ host, packs })` from `@lostcoords/ui/tsf`. The plugin reads the locale from tsf. Keep your existing setup if you need a different locale source.

### Changes

- Selective CSS builds now include the dock positioning and safe-area rules needed by a mobile navigation list. The last control can scroll clear of the dock (LCUI-188).
- Turbo keeps a cached preview from flashing as it hands off to the fresh response (LCUI-191).
- Lazy frames respect the server’s Retry-After delay before automatic retries on Turbo and htmx.
- Retry keeps its place while a request runs, blocks duplicate presses and becomes available again after a failed request or blocked form submission.
- Tooltips use popover colors and appear immediately on keyboard focus, with a 600 ms delay on hover.
- `<LcFormWith modelErrors>` now marks a tracked form dirty after a failed save, as documented. The flag stays off the HTML element.
- The TSX components type htmx 4's attributes themselves: `hx-swap` takes a swap style (`HtmxSwap`), `hx-method` a request method, `hx-boost` and `hx-validate` a boolean, and `hx-on:*`, `hx-status:*`, `hx-live:*` and the `:inherited` and `:append` forms are known. `HtmxAttributes` and `HtmxSwapStyles` stay open for a host or an app to merge into (LCUI-182).
- `@lostcoords/ui/tsf` exports `lostcoordsUi()`, the kit as a tsf plugin: it connects the request's locale, path and query, reads `X-Lc-Validate` and `X-Lc-Touched` for `ctx.validating` and `ctx.touchedFields` as `lc_touched_fields` does, and leaves the `lc-*` controllers out of the check of the app's views. It declares tsf's plugin types itself, so the package depends on no tsf (LCUI-182).
- `lc_form_with` and `<LcFormWith>` put every attribute that is not one of form_with's own options on the `<form>`, such as `hx-post` or `title`. Before, only `class`, `data`, `aria`, `id` and `style` reached it and the rest were dropped, as form_with drops them. `lc_form_with` also takes form_with's `builder:` (a subclass of the kit's builder), `allow_method_names_outside_object:` and `enforce_utf8:`, which it refused (LCUI-181, LCUI-183).

- Dialogs, remote forms and docs columns reserve room for the keyboard outline without moving their content. Open collapsibles let focused controls paint beyond the panel (LCUI-189).
- Code blocks and linked rows draw their ring inside the edge. Choice tiles and chips leave the ring to the label. Scrolling pickers and navigation stop fading focused items (LCUI-189).
- Playwright’s `assertFocusRing` and Rails’ `assert_lc_focus_ring` check a focused outline or scan a region for clipping. Component previews run the check at phone and desktop widths (LCUI-189).
- Use `lc-scroll-x` and `lc-scroll-y` inside padded containers to preserve keyboard and touch clearance. Flush controls get inset rings and the CSS checks warn about unprotected scrolling regions (LCUI-190).
- `assertTabWalk` checks keyboard navigation and samples rings for overlap. `assertScreenLayout` checks clipping, touch targets and nested scroll areas. Both ship with Rails equivalents (LCUI-190).
- Emoji quick choices stay keyboard-accessible in WebKit when the current emoji came from the full picker (LCUI-190).
- Segmented controls preserve their 44px touch area inside scrollers. Avatar controls, code tabs and split buttons leave space for keyboard focus (LCUI-190).
- Long words can wrap in headings, paragraphs and list items. Reduced motion disables smooth document scrolling (LCUI-190).
- `remote_dialog: :fit` or `remoteDialog="fit"` sizes a remote frame to its content. A skeleton keeps the loading announcement available to screen readers without a second visible message (LCUI-190).
- Editing an unnamed picker search no longer triggers autosave. Focusing a popover over a snap sheet leaves the sheet at its chosen height (LCUI-190).

## 0.28.2

### Upgrade

- Update `lostcoords-ui` or `@lostcoords/ui` to 0.28.2 and regenerate the kit's `AGENTS.md` block.

### Changes

- Grouped inputs with a custom picker slot fill their available width and draw one focus ring around the control. This fixes search in the emoji picker and app pickers such as WariWari's currency picker (LCUI-179).
- Secondary buttons and icon buttons use a quieter hover while keeping a stronger fill when pressed or open (LCUI-179).
- Theme documentation identifies the neutral surfaces, control fills and gray steps used by the defaults (LCUI-179).

## 0.28.1

### Upgrade

- Update `lostcoords-ui` or `@lostcoords/ui` to 0.28.1 and regenerate the kit's `AGENTS.md` block.

### Changes

- Turbo and htmx apps can prepare a remote dialog or sheet body before opening it, then reuse the ready or pending request once (LCUI-171).
- The Turbo guide shows how a permanent map and snap sheet keep their place as navigation replaces the sheet's contents (LCUI-175).
- Live validation keeps each form's error summary scoped to that form, avoiding a page-wide restyle when another summary is present (LCUI-177).

## 0.28.0

### Upgrade

- Update `lostcoords-ui` or `@lostcoords/ui` to 0.28.0 and regenerate the kit’s `AGENTS.md` block.
- If installing the npm package, include `@hotwired/stimulus` in the host dependencies so the app and kit share one Stimulus instance.
- Review app overrides for neutral surfaces, secondary action fills, compact section headings and phone sheet corners. Use the kit defaults where the app shares these roles, and keep your product’s accent and status colors in its theme.

### Changes

- Shared mobile defaults use softer light surfaces, warm charcoal layers in dark mode and readable text over cards and sheets (LCUI-176).
- Compact headings use 20px text on phones and can grow at a larger breakpoint. Secondary buttons and toggles change fill inside cards, and each touch segment has a 44px target (LCUI-176).
- Grouped fields, list rows and phone sheets use continuous corners in supporting browsers. Phone sheets share their surface with the sticky header and use a compact title (LCUI-176).
- Dialogs, overlays and fields restore keyboard focus without painting a spurious outline around an entire field group (LCUI-176).
- Turbo lazy frame retries wait for the failed load to finish and count each 503 once. Stimulus is a peer dependency of the npm package (LCUI-176).
- The Interface Design guide adds standards for mobile density and surfaces, with examples for review at narrow widths, in both themes and with longer translations (LCUI-176).

## 0.27.2

### Upgrade

- Update `lostcoords-ui` or `@lostcoords/ui` to 0.27.2 and regenerate the kit’s `AGENTS.md` block.

### Changes

- The Interface Design guide adds a brief for new screens and review steps for layout, copy, and visual emphasis at matching browser widths and states (LCUI-167).
- The Agents guide shows how Rails and TypeScript apps can refresh guidance during dependency updates and detect stale blocks in CI. Both updaters preserve app-owned whitespace and handle CRLF files and closing markers at the end of a file (LCUI-167).

## 0.27.1

### Upgrade

- Update `lostcoords-ui` or `@lostcoords/ui` to 0.27.1 and regenerate the kit's `AGENTS.md` block.

### Changes

- Chromium page checks can enforce opt-in encoded response-body budgets for scripts, stylesheets, images, fonts and other resources. The Ruby block or Playwright navigation callback lets the checker follow redirects and exclude cross-origin chains (LCUI-166).
- The Testing guide shows how to set per-route limits through the Rails deployment compression layer and compare them with a production Chromium audit. Fast Pages explains the lab and field performance measures (LCUI-166).
- The full renderer mutation run scored 92.73%, with 6,961 detected, 546 surviving and four equivalents excluded. The floor is 92%.

## 0.27.0

### Upgrade

- Update `lostcoords-ui` or `@lostcoords/ui` to 0.27.0 and regenerate the kit’s `AGENTS.md` block.
- Remove `size: :eyebrow` or `size="eyebrow"` where a heading already identifies the section. For a real label, use `size: :label` or `size="label"`.
- Replace `lc-text--eyebrow` via the text helper’s label size. Replace `text-eyebrow` with `text-label`. Move intentional `font-eyebrow` styling and its tokens `--font-eyebrow`, `--text-eyebrow`, `--text-eyebrow--line-height`, `--text-eyebrow--letter-spacing` and `--text-eyebrow--font-weight` to the app theme.
- For `lc_image` or `LcImage` with `border border-border` for a photo edge, use the `outline` variant and remove the border utilities. Use a surrounding surface for a structural border.
- If your Rails app scopes component stylesheets, include `:lc_image` for the image outline stylesheet.

### Changes

- Recent expenses and the other composition examples use real labels, comparable rows and named progress. The interface design guide and review skill cover authoring and browser verification (LCUI-165).
- Reading paragraphs wrap more evenly. The image outline variant gives a photo an inset edge on both themes (LCUI-165).
- Carousel, reorder, collapsible and dock respect reduced-motion settings. The shared motion checks also catch identifiable moving transitions without a reduced-motion guard (LCUI-165).
- The full renderer mutation run scored 92.73%, with 6,961 detected, 546 surviving and four equivalents excluded. The floor is 92% (LCUI-165).

## 0.26.5

### Upgrade

- Update `lostcoords-ui` or `@lostcoords/ui` to 0.26.5.
- To open a dialog before its form arrives, render its shell on the page and use `data-lc-remote-dialog` on the opener. The response supplies the identified body frame.
- When using `LcImage`, configure the host's image resolver to return the asset URL, width and height.

### Changes

- Remote dialogs and phone sheets open immediately, keep their header and Close control in place, and load the body under Turbo and htmx. Closing discards the pending answer, and recoverable errors offer Retry (LCUI-161).
- Astro 6 and 7 render the kit's JSX components through `@lostcoords/ui/astro` and use the shared htmx runtime (LCUI-98).
- `LcImage` uses host asset metadata for intrinsic dimensions, with independent width and height overrides and required alt text (LCUI-105).
- The segmented selection indicator slides and resizes between unequal options in WebKit and Chromium. Reduced-motion and forced-colors preferences keep a static selection (LCUI-160).
- Done on an input ends editing in Linux WebKit, including when that engine leaves the `enterKeyHint` property unset (LCUI-125).
- The docs reserve space for the contents column before it arrives, and theme examples fit narrow previews with wider system text (LCUI-125, LCUI-135).
- Apps can check that named elements stay in place during browser interactions with `assertStableLayout`. Hosted CI runs timing budgets with one worker (LCUI-162, LCUI-135).
- Rails and TSX agree on explicit toggle states, field-owned select labels, and table-of-contents links. The full mutation run scored 92.72% across 7,505 mutants after excluding four equivalents. The floor is 92% (LCUI-93).

## 0.26.4

### Upgrade

- Update `lostcoords-ui` or `@lostcoords/ui` to 0.26.4. No application changes are required from 0.26.3.
- For smoother keyboard opening in Chrome on Android, add `interactive-widget=resizes-content` to the existing viewport meta tag. This resizes the whole page, so check other fixed controls.
- To animate the form as a group, put `data-lc-sheet-content` on a plain wrapper around the fields directly inside the form. Keep the header and Save button outside the scrolling form.

### Changes

- Phone sheets keep the focused field clear of the keyboard in nested scrollable forms, including forms with a sticky footer (LCUI-156).
- A second keyboard resize, such as an autofill bar appearing, no longer adds the same scroll distance twice. Grouped fields animate into view as the keyboard opens (LCUI-157).
- In a phone sheet, `enterkeyhint="done"` on a single-line input ends editing without submitting. Normal Return, multiline input and Japanese text conversion keep their usual behavior (LCUI-157).

## 0.26.3

### Upgrade

- Update `lostcoords-ui` or `@lostcoords/ui` to 0.26.3. No application code changes are required from 0.26.2.

### Changes

- Search, comboboxes, pickers, validation and autosave wait for text conversion to finish. Keyboard shortcuts and carousel arrows leave candidate selection to the input method (LCUI-155).
- When you tap a text area with the keyboard open, the sheet fits the editor above it, including during Japanese conversion on Android Chrome (LCUI-107).
- Input states and scrolling pill groups share the `lc-field-states` and `lc-scroll-pills` utilities.
- Rails detects which modules to preload without rescanning multibyte text for every match (LCUI-151).
- Search and combobox filters reuse the query across rows. Typing in a picker avoids a full keyboard navigation scan (LCUI-153).
- Replacing a file or avatar input discards work still in progress for the old field (LCUI-149).
- The avatar cropper responds to wheel zoom in Linux Chromium (LCUI-134).
- Sheet controls stay clear of the scrollbar gutter on desktops with persistent scrollbars (LCUI-132).
- Lazy menu items reserve the icon column from their first frame in WebKit (LCUI-137).
- TSX rejects whitespace-only tab labels consistently with Rails (LCUI-93).
- A successful save keeps later edits, replacement files and drafts intact on Turbo and htmx (LCUI-138).
- Changing a remote search query immediately removes the previous results from keyboard and pointer selection (LCUI-139).
- Canceling a reset preserves emoji, toggle and tag selections (LCUI-140).
- Resetting a stepped form recalculates which fields are required and what the review shows (LCUI-141).
- Unfinished tags stay editable in drafts and during background saves. Enter or an explicit Save commits them (LCUI-142).
- A table keeps its selection range across row replacements and releases Shift selection when focus moves (LCUI-143).
- Removing a selected tab restores a visible panel and a keyboard stop without taking focus from elsewhere (LCUI-144).
- Holding Space keeps a reorder item picked up. Removing a row leaves a handle reachable by Tab (LCUI-145).
- If copying fails after you move focus, the manual fallback leaves focus where you put it (LCUI-146).
- Showcase examples use unique IDs, and the currency trigger opens the dialog it names (LCUI-147).
- Resetting a file drop clears the list and prevents a pending resize or the next selection from restoring discarded files (LCUI-127).
- Resetting an avatar upload restores the original preview and discards pending crops (LCUI-130).
- A form reset restores combobox labels, selected options and submitted values together (LCUI-128).
- Date descriptions and character counts follow the field when a form resets (LCUI-129).
- TSX keeps single-quoted SVG attributes on app icons and rejects unregistered names such as `constructor` (LCUI-124).
- Japanese ruby annotations have room above the text when rendered in Noto Sans CJK JP (LCUI-125).
- The snap sheet example wraps its actions on narrow screens (LCUI-131).

## 0.26.2

### Upgrade

- Update `lostcoords-ui` or `@lostcoords/ui` to 0.26.2. No application code changes are required from 0.26.1.
- If you check the generated agent instructions, refresh them with `bin/rails g lostcoords_ui:agents`
  or `bunx lc-check --agents`.

### Changes

- Icons include [brand marks](packages/ui/icons/BRANDS.md) such as `brand-codex`, `brand-gemini` and `brand-rails` (LCUI-122).
- Badges can scale with surrounding text and use colours matched to their icons (LCUI-122).
- Remote comboboxes stop accepting results from the previous query as soon as you edit the field (LCUI-110).
- After a filter finds no matches, the first arrow press highlights the selected option again (LCUI-113).
- Editing or dismissing a pending search cancels the earlier Enter press (LCUI-111).
- The first tap on a collapsed toast stack expands it. A second tap activates Undo or Dismiss (LCUI-115).
- Keyboard reordering keeps the handle in view when you move an item or cancel the move (LCUI-112).
- The emoji picker waits for the catalog before announcing an empty result (LCUI-114).
- Autosubmit sends a replacement file even when its name and size match the previous file (LCUI-116).
- Form review omits answers from skipped steps and preserves them if you return to those steps (LCUI-117).
- Removing a file while another image is resizing keeps the new image (LCUI-118).
- After you confirm Leave, Turbo history no longer restores the discarded edits (LCUI-119).
- Closing a sheet during a drag cancels the gesture before the pointer lifts (LCUI-120).
- Resetting a form restores both the original tags and their submitted values (LCUI-121).

## 0.26.1

### Upgrade

- Take 0.26.1 instead of 0.26.0 from RubyGems: 0.26.0 stopped every app from booting (it read
  `spec/cases/normalize.yml`, which the gem doesn't ship).
- Japanese `<em>` has no dots: find `:where(em):lang(ja) { text-emphasis: none; }` (or any override of the
  kit's `text-emphasis` on `em`) → delete it. An app that wants a mark on an `<em>` sets `text-emphasis` itself.
- An `image_tag "x.svg", class: "w-64 h-auto"` is now an `img_size` finding → `lc_image "x.svg", class: "w-64 h-auto"`.
  An app's own helper that reads a file's size (wariwari's `sized_image_tag`) → delete it and call `lc_image`.

### Changes

- Japanese `<em>` draws no emphasis dots (LCUI-103). 0.26.0's `text-emphasis: filled sesame` landed on every
  `<em>`, including the coloured accent in a heading (wariwari's), and there is no setting for it: the kit never
  draws them. `<em>` stays upright (kana and kanji have no italic) with the browser's weight; colour or
  weight is the app's to add. The 0.26.0 line that says `<em>` is a dot over each character is history.
- `lc_image "logo.svg", alt: "", class: "w-64 h-auto"` is `image_tag` with the asset's own `width` and
  `height` (LCUI-104), so the browser keeps the room before the file arrives and the page doesn't shift; CSS still
  sets the rendered size, and `width:` or `height:` of your own win. It reads the header of an SVG (viewBox, else
  width and height), PNG, GIF, JPEG, WebP or AVIF, found through Propshaft or Sprockets (else `public/`), once per
  file. A missing asset, a URL or a file it can't measure raises an `ArgumentError` naming it. Rails only: a
  TypeScript host has no asset pipeline to read (LCUI-105 tracks one for tsf).
- ViewCheck and `bunx lc-check` no longer count `h-auto` or `w-auto` as a dimension: `class: "w-64 h-auto"`
  with no `width`/`height`/`size` is an `img_size` finding, and its message names `lc_image`. The fast pages guide
  and the README's web rules name it, and the guide's hero image is `fetchpriority: "high"` and not lazy.
- The gem boots as RubyGems installs it (LCUI-100). The conformance cases and the TypeScript
  generator (`Lostcoords::Ui::Cases`, `Lostcoords::Ui::Typescript`) are the kit's own tooling and no
  longer load with `require "lostcoords/ui"`. A test installs the built gem away from the
  repository, boots an eager-loaded Rails app on it and renders a component.
- The gem ships the rules and findings tables used by the Rails AGENTS generator and ViewCheck.
  The installed-gem test exercises both alongside the app boot.
- The dock and a docked nav list hide again while the on-screen keyboard is open (LCUI-101). 0.26.0's
  rebuilt keyboard helper dropped the shared watch they called, so a page with a dock threw on every
  resize, and the dock stayed over the keyboard.
- Panels (menu, popover, select, combobox, emoji picker, tooltip) and lc_search's anchored results are bounded by what a phone's on-screen keyboard leaves, not by the window: a list no longer opens behind the keys, and is placed again when the keyboard rises or leaves (LCUI-95).
- 0.26.0's Upgrade checklist said `FloatingPanel` was unchanged under the `CatalogPicker` entry and changed
  (its parts are the slots `panel-trigger` and `panel`) under its own. The second is true; the 0.26.0 entry
  now says only that, and the tsf (B22, B21) bullets it listed twice stand once (LCUI-102).
- ViewCheck and `bunx lc-check` let a popover through that is a `FloatingPanel`'s panel: write
  `data-slot="panel"` on the `[popover]` element, as the base's markup does, and `hand_built_widget` no longer
  flags it. A view can't tell which controller extends `FloatingPanel`, so the slot is the marker.
- `hand_rolled_stack` says that `lc_stack` (`LcStack`) is flex: a hand-rolled stack is mostly a grid, and a
  child's `justify-self-*` needs `self-*` once it is a stack. The component's `block` doc says it too.
- `bin/rails "lostcoords_ui:fix[spacing_step]"` applies the replacement the `spacing_step` finding prints
  (`gap-3` to `gap-heading`) in an app's views. It lists the changes and writes nothing until `WRITE=1`; the
  app's allowlist applies, and a class built from parts is listed as left for you. `hand_rolled_stack` has no
  fixer, as its replacement changes the element's tags and takes its other classes into `class:`. Rails only:
  `bunx lc-check` has no fix path.
- A phone sheet's scroll and its drag share one touch (LCUI-94). Content pulled down to its top
  takes the sheet with it as the finger goes on, where a second pull was needed, and a sheet pushed
  up from medium, or a snap sheet from a lower rest, scrolls its content once it is fully open. No
  app code changes: `trackDrag` asks `claims` again while a scroller has the touch, and takes a
  `scroller(target)` whose bounce at the top it turns off for such a pull.
- Use a full phone sheet for forms and a half sheet for buttons, lists and choices (LCUI-94).
  Focusing a text field expands a half sheet to full height. A full sheet scrolls the field
  and its label clear of the keyboard, or the tapped line in a tall text area. A short sheet
  sized to its content rises with the keyboard. Put Cancel and Save in the header so they
  stay in reach when the keyboard covers the bottom of a full sheet. A snap sheet expands
  for a text field and returns to its previous height when the keyboard closes. A form directly
  after the header scrolls independently, so bouncing at the top keeps the actions in place.
  Both sheet types share the same surface (`lc-sheet-frame`), centred grip (`lc-sheet-grip`),
  resize button (`lc-sheet-handle`) and title bar (`lc-sheet-titlebar`). A heading between
  buttons aligns the outer actions with the content inset. Tap the grip to change height on
  sheets with more than one height.

## 0.26.0

0.26 makes TypeScript a host beside Rails. The same components render from ERB helpers or from JSX
(`@lostcoords/ui/jsx`), and every behaviour runs under Turbo or htmx through one host layer.
Japanese gets its own fonts, typography and input handling. Nothing has a deprecation period: the
Upgrade checklist names each change an app makes, with what it finds in sagyocafe, wariwari and
shirabe. The npm package for this version isn't published yet.

### Upgrade

#### Rails

- The kit's modules are served from the gem's `packages/ui/js`, so their asset URLs lose the
  `lostcoords/ui/` directory (`/assets/helpers/drag-<digest>.js`, not
  `/assets/lostcoords/ui/helpers/drag-<digest>.js`). The importmap names are unchanged. Find a
  `pin` or `pin_all_from` of a kit file by its path (`to: "lostcoords/ui/index.js"`,
  `Engine.root.join("app/javascript/lostcoords/ui/helpers")`) → delete it, so the kit's own map
  pins the module. An app that drops the kit's map and pins the kit itself (shirabe
  `config/application.rb:24`, `config/importmap.rb:51-53`) keeps its pins with the new paths:
  `pin "lostcoords/ui", to: "index.js"` and `pin_all_from
  Lostcoords::Ui::Engine.root.join("packages/ui/js/helpers"), under: "lostcoords/ui/helpers",
  to: "helpers", preload: false`; deleting them there leaves the page with no kit script. Find a
  read of the gem's controllers by path → `Lostcoords::Ui.controllers` (each identifier to its logical asset path;
  shirabe's `gem_files` becomes `Lostcoords::Ui.controllers.values.map { File.basename(it) }`), and
  `asset_path("lostcoords/ui/controllers/<name>")` → `asset_path("controllers/<name>")` (shirabe
  `app/models/stimulus_registry.rb:11,60`, `app/views/layouts/wiki.html.erb:20`). Find a test that
  matches `/assets/lostcoords/ui/` → match the module's name (sagyocafe
  `test/helpers/ui/map_helper_test.rb:48`).
- The gem's sources moved: `app/assets/tailwind/lostcoords/ui` is `packages/ui/css`,
  `app/javascript/lostcoords/ui` is `packages/ui/js` and `vendor/heroicons` is
  `packages/ui/icons`. An app script that reads the gem's files (`bundle info --path
  lostcoords-ui`) by those paths → the new ones, or it finds nothing and passes in silence
  (wariwari `bin/house-rules:566,621,640`, sagyocafe `bin/house-rules:539,633,722,741`).
- Run `bin/rails g lostcoords_ui:agents` again: the block names 0.26.0, and it now has a blank
  line after its opening comment, which Prettier wants (an app that ran Prettier over the 0.25
  block keeps no diff).
  The block also gains Calling components, JavaScript and Lifecycle sections, and its docs index
  writes a component file with one unnamed helper as `|alert`, not `|alert:lc_alert`.

- Firefox 128 and 129 are below the floor (`Lostcoords::Ui::BROWSERS` says `firefox: 130`). An app that passes `allow_browser versions: Lostcoords::Ui::BROWSERS` (sagyocafe, wariwari, shirabe) changes nothing; one that writes `firefox: 128` by hand → `firefox: 130`, and a test that checks the floor with Firefox 127 and 128 → 129 and 130 (wariwari `test/integration/browser_floor_test.rb:19-20`).

- `lc_combobox` fetches its own options in place of its `<turbo-frame>`, and its markup writes no `data-action` or `data-lc-combobox-target`. Find `data-lc-combobox-<name>-value` in a test or a view → `data-lc-combobox-<name>` (`src`, `param`, `free-text`, `multiple`, `empty`, `one`, `other`), and `data-lc-combobox-error-value` → `data-lc-combobox-error-text`; find `data-lc-combobox-target=` → the part's `data-slot` (`combobox-panel`, `combobox-chip-template` are new; the rest had one). The results element is a `<div data-slot="combobox-results">`, not a `<turbo-frame>`: find a test or a stylesheet that selects `turbo-frame#<id>-results` → `#<id>-results`. An `lc_combobox src:` endpoint needs no change: the request still carries `Turbo-Frame: <id>-results`, and the answer may wrap its options in a `<turbo-frame>` or any element with that id (`lc_combobox_results` does); an answer without it counts as a failed load. wariwari and sagyocafe write none of these by hand; to check after upgrading, sagyocafe `app/views/maps/_search_bar.html.erb:17` and wariwari `app/views/shared/_global_search.html.erb:1`.

- `lc_search`, `lc_emoji_picker` and `CatalogPicker` write no `data-action` and no `data-lc-<name>-target`, and their options lose `-value`. Find `data-lc-search-<name>-value` (`src`, `param`, `shortcut`, `empty`, `one`, `other`, `history`, `history-limit`, `history-items`, `anchored`) and `data-lc-emoji-picker-<name>-value` (`auto-submit`, `catalog-url`, `recent-scope`) in a test or a view → the same without `-value`, and `-error-value` → `-error-text`; find `data-lc-search-target=bar` (and the other targets) → `[data-slot=search-bar]` (new slots: `search-bar`, `search-clear`, `search-dialog`, `search-glyph`, `search-history-row`, `search-input`, `search-stack`, `search-status`); the emoji picker's `emoji-picker-trigger`, `emoji-picker-loading`, `emoji-picker-error` and `emoji-picker-empty` slots are the `CatalogPicker` slots `picker-panel-trigger`, `picker-panel-loading`, `picker-panel-error` and `picker-panel-empty` (new, with `picker-panel-search-input` and `picker-panel-status`). sagyocafe `test/system/map_shell_test.rb:168`.

- A controller that extends `CatalogPicker` reads its parts as getters and its options as attributes. Find `this.panelTarget`, `this.triggerTarget`, `this.bodyTarget`, `this.searchInputTarget`, `this.resultsGridTarget` → `this.panel`, `this.trigger`, `this.body`, `this.searchInput`, `this.resultsGrid` (also `tabs`, `results`, `resultsCount`, `empty`, `loading`, `error`, `status`); `this.catalogUrlValue` → `this.catalogUrl`; `static previewTargets = [...]` → `static previewSlots = [...]` (slot names, named after your controller: `currency-picker-preview-*`); `data-<identifier>-catalog-url-value` → `data-<identifier>-catalog-url`. `this.panel` was the open panel, now it is the panel part: `closed()` returns whether one was open, so `const wasOpen = Boolean(this.panel); super.closed(); if (wasOpen) …` → `if (super.closed()) …`. The picker hears its parts by slot, so the markup gives each its slot and drops the base's actions: `data-slot="picker-panel-trigger"` on the trigger (drop `click->…#toggle`), `picker-panel-search-input` on the field (drop `input->…#filter keydown->…#onSearchKeydown`), `picker-panel-results`, `picker-panel-results-grid`, `picker-panel-results-count` and `picker-panel-empty` on those parts; drop `keydown->…#navigateGrid focusin->…#trackGridFocus` from `panel.body`, `pointerover->…#preview focusin->…#preview` from the panel and `click->…#jumpTo` from each tab (its own `click->…#select` stays). Your own `data-<identifier>-target` attributes may stay. wariwari: `app/javascript/controllers/currency_picker_controller.js:8-9,70,110-114` and `app/views/shared/_currency_picker.html.erb:9-80`.

- An outlet onto `lc-emoji-picker` that reads `picker.customTarget` → `picker.custom`. wariwari `app/javascript/controllers/group_icon_controller.js:27`.

- `lc_toc` renames `root:` to `scroller:` (`removed :root` names it), and `data-lc-toc-root-value` is
  `data-lc-toc-scroller`; `lc_toc`'s own `root` was also the element the controller found, which is
  why it could not stay an option. Find `lc_toc(root:` → replace with `lc_toc(scroller:`. No app
  passes it.
- A link of your own in an `lc-toc` takes `data-slot="toc-link"`, not `data-lc-toc-target="link"`
  (`lc_toc_target: "link"`). Find `lc_toc_target: "link"` → replace with `slot: "toc-link"`
  (wariwari `app/views/shared/_marketing_nav.html.erb:3`).
- The wiring of `lc-toggle`, `lc-selection`, `lc-tabs`, `lc-nav`, `lc-toc`, `lc-carousel`,
  `lc-char-count`, `lc-date-format` and `lc-scroll-keeper` is gone from their markup, so a
  selector, test or script that reads it needs the new name. Find `data-lc-<name>-<option>-value` →
  replace with `data-lc-<name>-<option>` (`data-lc-tabs-param`, `data-lc-carousel-start`,
  `data-lc-carousel-counter`, `data-lc-toc-orientation`, `data-lc-date-format-type`, `-style` and
  `-locale`, `data-lc-scroll-keeper-key`); `data-lc-selection-value-value` stays, as lc-selection
  keeps its Stimulus value. Find `data-lc-<name>-target="<part>"` → replace with the part's
  `data-slot` (`tabs-trigger`, `tabs-panel`, `toggle-group-item`, `nav-list-link`, `toc-link`,
  `toc-indicator`, `carousel-slide`, `carousel-viewport`, `carousel-previous`, `carousel-next`,
  `carousel-dot`, `carousel-counter`, `carousel-status`). The three apps write none of them
  (checked in `app/` and `test/`); `data-lc-selection-target="option"` was read by
  `test/browser/toggle_group.spec.js` only.

- Forms and files (LCUI-64) on `LcController`: a hand-written `data-lc-<controller>-<name>-value` → `data-lc-<controller>-<name>`, and a `-target` → the part's `data-slot`. `lc-file-drop`: `data-lc-file-drop-max-bytes`, `-max-total`, `-max-edge`, `-too-large`, `-total-too-large`, `-wrong-type`, `-remove-label` (no `-value`); the `lc-file-drop#remove` action is gone, the remove button is heard by its slot `file-drop-remove`. `lc-table`: `data-lc-table-one`, `-other`, `-all` and `-matching`; its parts are the slots `table-select` (the row and header checkboxes), `table-clear` and `table-matching-field`. `lc-form-steps`: `data-lc-form-steps-current-value` → `data-lc-form-steps-current`; its stepper, steps and buttons are heard by their slots. `lc-reorder`: `data-lc-reorder-orientation`, `-drag` (`row`, 0.25's `drag: "row"`), `-submit`, `-picked`, `-moved`, `-dropped` and `-cancelled`; its list, items, handles and status are heard by their slots. `lc-avatar-upload`: `data-lc-avatar-upload-crop-size`, `-original`, `-initials-from` and `-remove-confirm`; the crop dialog's controls are heard by their slots (new: `avatar-upload-input`, `-toggle`, `-zoom-slider`, `-straighten`, `-zoom-in`, `-zoom-out`, `-turn-left`, `-turn-right`, `-apply`, `-menu-change`, `-menu-remove`; the badge menu's two options carry them in place of `menu-item`). `lc-avatar-upload#choose` and `#color` stay actions an element of yours may call (sagyocafe `accounts/_avatar_field.html.erb:29` calls `#color`; both apps listen for `lc-avatar-upload:initials`). No app writes any of the others (the three apps call `lc_avatar_upload`, `lc_reorder`, `lc_file_drop`, `form.file_field`, `lc_table` and `lc_form_steps`; sagyocafe listens for `lc-form-steps:shown` and `:left` only).
- Sheets (LCUI-63) on `LcController`: `data-lc-sheet-open-value` → `data-lc-sheet-open`, `data-lc-sheet-page-url-value` → `data-lc-sheet-page-url`, `data-lc-sheet-detents-value` → `data-lc-sheet-detents`, `data-lc-sheet-keep-in-frame-value` → `data-lc-sheet-keep-in-frame` and `data-lc-snap-sheet-rests-value` → `data-lc-snap-sheet-rests`, in a test or a hand-written `<dialog>` that names them. The helpers' `data-lc-sheet-target="grabber"` and `data-lc-snap-sheet-target="handle"` and `"body"` are gone: the parts are heard by their slots `sheet-grabber`, `snap-sheet-handle` and `snap-sheet-body`, which a hand-written sheet gives them in place of the target and of `data-action="lc-sheet#toggleDetent"`, `lc-snap-sheet#cycle`, `keydown->lc-snap-sheet#key` and `focusin->lc-snap-sheet#reveal`. `lc-snap-sheet#settle` with its params stays an action. App hits: wariwari `test/integration/remembered_groups_test.rb:70,73,81`, `test/controllers/groups/scans_controller_test.rb:20,34` and `test/controllers/participant_merges_controller_test.rb:65` (`-page-url-value`); shirabe `test/integration/mined_sentences_test.rb:88` and `test/integration/card_browser_test.rb:271`. sagyocafe calls `lc-snap-sheet#settle` only (`places/_sections.html.erb:10`, `layouts/map.html.erb:87`, `place_submissions/_form.html.erb:31`).
- Toasts (LCUI-61) on `LcController`: a toast's timeout is `data-lc-toast-timeout`, with no `-value`, and the helper writes no `data-action`. Find `data-lc-toast-timeout-value` in a test or a view → `data-lc-toast-timeout` (no app hit). Optional, not a break: a toast an app's controller clones from a template → `document.dispatchEvent(new CustomEvent("lc:toast", { detail: { message, tone } }))`, which shows a text-only toast in the layout's region (wariwari `app/javascript/controllers/held_toast_controller.js` keeps its after-refresh toast as a template; shirabe `app/javascript/controllers/review_controller.js:394` clones `grade_failed_toast`).
- Look fixes from 0.25's adoption (LCUI-37, 87, 89, 90), each a stopgap an app can drop, none required: wariwari's `app/assets/tailwind/tokens.css` block `.lc-glass--menu { --lc-row-hover-bg … }` and `html[data-theme="dark"] .lc-glass--menu { --lc-glass-edge … --lc-glass-rim … @variant sm { --lc-glass-fill … } }` → delete it, the kit's menu and picker glass has those values. sagyocafe's `places/_card` `look_class` ALLOWED entry (a page-filled interactive card) → `variant: :interactive` with `class: "[--lc-card-surface:var(--background)]"` (add `[--lc-tile-bg:initial]` for the page's tiles), and its `border-border data-selected:border-primary` → `--lc-card-edge-width` and `--lc-card-edge`; the drawer's `[--text-subheading--line-height:1]` → `[--lc-dialog-title-leading:1]` (its `leading-none` on the title too); `@theme { --spacing-section: calc(var(--spacing) * 8) }` in `app/assets/tailwind/tokens.css` → `[--lc-section-spacing:2rem]` on the map panel only, so the editorial pages keep the growth.
- Glass across every surface (B38): wariwari's `html[data-theme="dark"] .lc-glass--menu { --lc-glass-edge … --lc-glass-rim … @variant sm { --lc-glass-fill … } }` block in `app/assets/tailwind/tokens.css` (B24's stopgap, still there if not yet deleted) → delete it: it now pins the 7% edge and the 94% fill that the kit dropped, so its menus would stay flat grey while every other glass is frosted. The menu's `--lc-row-hover-bg` line stays or goes as before. Nothing else changes: `--lc-glass-menu-edge` and `--lc-glass-menu-rim` keep their names, now the shared edge and rim unless set, and `--lc-glass-fill` set on a bar, disc or the dock's panel no longer reaches it, so set `--lc-glass-bar-fill` there (`--lc-glass-float-fill` for a menu, picker or toast).

- One allowlist for every check (LCUI-85). `config.lostcoords_ui.allow` maps a key to the reason it
  may stay, read by every `assert_lc_*` and its rake task: the check, a colon and the key the
  finding prints in its `(allow: "…")` hint (`"views:app/views/x.html.erb:kit_class"`,
  `"views:app/js/receipt.js:rebuilt:navigator.share"`, `"contract:--lc-own"`,
  `"stylesheet:::selection"`, `"motion:linear:.toast-bar"`). Each needs a reason, and an entry no
  finding needs any more fails in every check. The old ways are gone: an `allow:` keyword or a
  `stylesheet_allow` or `motion_allow` setting raises and says where its entries go. Find
  `assert_lc_views(root:, allow: {…})`, `assert_lc_contract(root:, allow: […])`,
  `assert_lc_stylesheet(…, allow:)` and `assert_lc_motion(…, allow:)` → delete `allow:` and put each
  entry in `config.lostcoords_ui.allow` with its check's prefix (`"app/…:look_class"` →
  `"views:app/…:look_class"`; a Regexp key stays a Regexp; a contract name `"lc-own"` →
  `"contract:lc-own"` with a reason); find `config.lostcoords_ui.motion_allow` and
  `config.lostcoords_ui.stylesheet_allow` → the same hash, `"motion:"` and `"stylesheet:"` before
  each key. App hits: sagyocafe `test/lib/lostcoords_ui_test.rb:21` (`ALLOWED`, six `views:`
  entries, one of them the `rebuilt` warning for `section_tabs_controller.js`); wariwari
  `test/lib/ui_views_test.rb:14` (the `assert_lc_views` hash, 18 Regexp entries and two `no_store`
  paths), `test/lib/ui_contract_test.rb:10` (`allow: []`, delete it) and `config/application.rb:36`
  (`stylesheet_allow`, one `"stylesheet:::selection"`) and `:67-71` (`motion_allow`, four `"motion:"` entries); shirabe
  `test/lostcoords_ui_contract_test.rb:17` (`VIEW_ALLOW`, the `allow:` of the `assert_lc_stylesheet` call at `:24`).
  An app can then replace its tests with one line, `assert_lc_checks(root: Rails.root)`
  (`lostcoords/ui/test/checks_assertions`: contract, views, stylesheet, components, motion and
  agents), so a check the kit adds reaches the app on upgrade.
- A warning is acknowledged like a finding. A `rebuilt` warning (wariwari `receipt_printer.js` calls
  `navigator.share` with a PNG the kit's copy button can't share) takes
  `"views:app/javascript/helpers/receipt_printer.js:rebuilt:navigator.share" => "why"` and stops
  printing; the entry fails once the call is gone. Every `rebuilt` finding now has a token for the key
  (`navigator.share`, `navigator.clipboard.write`, `IntersectionObserver`, `localStorage`, `progress`,
  `showModal`), where the `navigator.share` key before matched nothing and failed as stale.
- Find a hand-written `matchMedia("(width >= 80rem)")` (sagyocafe `app/javascript/controllers/map_list.js:8` reads `--map-wide`, a custom property that
  `app/assets/tailwind/app/map.css:81` sets under an `xl` query, for `map_transition.js`'s xl) →
  `import { atLeast, isAtLeast } from "lostcoords/ui/helpers/viewport"` and `isAtLeast("xl")` or
  `matchMedia(atLeast("xl"))`, then delete the `--map-wide` property and its media rule.

- Tab and sidebar switches (LCUI-86, LCUI-88): `lc_nav_list`'s indicator is at the pressed link in the same frame, with no slide, and a list that a render replaced no longer starts its indicator where the old list had it. Find an `lc_nav_list id:` that was there only to carry the indicator (the carry is gone; the list needs no `id:`) → delete the `id:`. wariwari's `transition_name: "group-tabs"` can go too if its view transition was there for the slide (`groups/_tabs.html.erb:10`). Find a `turbo:frame-render` listener that scrolls to the top after a tab swap → delete it and take the kit's `scroll:` (`:keep` by default, which brings the frame's top to the sticky offset only when it has gone above it; `scroll: :top` always does; `scroll: false` leaves the scroll to the app): wariwari `app/javascript/helpers/group_tabs.js:126-131` (`scrollTo({ top: 0, behavior: "instant" })`, one frame after the new content paints, which is the twitch), and its `turbo-frame[data-arriving]` fade (`page-transitions.css:60-62`, `arrive()` at `group_tabs.js:133-136`), which the swap no longer needs. Find `max-sm:[&_a]:px-tight` on an `lc_nav_list` → `size_until: :sm`: sagyocafe `app/views/accounts/_navigation.html.erb:1` (a row compact only below `sm`; the class also shrank the underline to a dot). A list whose links replace nothing (tabs that show or hide panels) can ask for the old slide with `slide: true`. wariwari, shirabe: no `lc_nav_list id:` found; sagyocafe: none.
- Menus and popovers have no targets and no actions in their markup (B31). Find `data-lc-menu-target` or
  `data-lc-popover-target` in a selector or a test → the trigger is `[aria-haspopup="menu"]` (or
  `"dialog"`) inside the `[data-lc-menu]` host, and the panel is its `[popover]`. wariwari
  `test/system/work_budget_test.rb:28`, `test/system/groups_index_test.rb:66`,
  `bin/landing-recordings:168,294`; shirabe `test/integration/study_session_chrome_test.rb:122`,
  `test/system/mobile_navigation_test.rb:52,59`; sagyocafe: none. Find `data-action="click->lc-popover#close"`
  (or `lc-menu#close`) on an element of yours → `data-lc-popover-close` (`data-lc-menu-close`): shirabe
  `app/views/settings/_dictionary_reveal.html.erb:46`. Find `click->lc-popover#toggleFromRow` on a row →
  `data-lc-popover-row` on the host: wariwari `app/views/shared/_member_row.html.erb:72`. A menu item's
  role says what a press does now (`menuitem` closes, `menuitemcheckbox` flips, a `menuitemradio` button
  chooses), so an item of yours needs no action; `ViewCheck` names the replacement for each old action.
- `FloatingPanel` (`lostcoords/ui/helpers/floating_panel`) is an `LcController`: its parts are the slots
  `panel-trigger` and `panel`, and it publishes `panel`, `trigger` and `triggers` as getters, with
  `isOpen`, `open`, `close`, `toggle` and `focusOnClose` as before. Find a subclass's
  `data-<identifier>-target="popover"` → `data-slot="panel"`, and `data-<identifier>-target="trigger"` →
  `data-slot="panel-trigger"` (a click on it toggles, so drop the `click->…#toggle` from its `data-action`).
  wariwari `app/views/shared/_amount_calculator_keys.html.erb:4`, `app/views/rent_calculators/_tool.html.erb:62`,
  `app/views/home/_split_demo.html.erb:75` (`amount_calculator_controller.js` keeps its own targets, `toggle`,
  `close` and `focusOnClose`). `lostcoords/ui/helpers/morph` and its `keepThroughMorph` are gone, with no
  app hits.
- B39, nothing warns first any more. Find `Lostcoords::Ui::Deprecation`, `Rails.application.deprecators[:lostcoords_ui]`,
  `warn_deprecated`, `deprecated:` in a component's spec and `Contract.to_h[:deprecations]` → delete them; a removed
  option raises with its replacement. Find `allow:` on `assert_lc_views`, `assert_lc_contract`, `assert_lc_stylesheet` or
  `assert_lc_motion`, and `config.lostcoords_ui.stylesheet_allow` or `motion_allow` → one `config.lostcoords_ui.allow`
  with the key each finding prints (`views:`, `motion:`, `stylesheet:`, `contract:`). Find `state` imported from
  `@lostcoords/ui/jsx` → delete it.
- B32, the checks are one table (`spec/view_check.yml`) and the rules are eight. Rule 2 and 5 are rule 2, 4 and 7 are rule 4,
  `update_or_wait` is in the Requests guide, so an app's AGENTS block names the old numbers: run
  `bin/rails g lostcoords_ui:agents` (`bunx lc-check --agents`) again. `assert_lc_checks` (Rails) and `lc-check` (TypeScript)
  are the one default for an app; its `bin/house-rules` loses what they hold: the `focus`, `stale_js_selector`,
  authored and script state-class rules, `universal-ancestor` (`universal_has`), `duration` (MotionCheck) and the
  `lc_*_class(` rules `hand_built_button`, `destructive_button` and `view_class_builder`, which look for helpers that
  are gone. New findings, as warnings: `spacing_step` (`gap-3` → `gap-heading`; the kit names six steps; on a kit call's `class:` for gap, space, margin and padding, and on any other element for gap, space and margin only; `p-0`, `scroll-mt-*`, negatives and `before:` offsets pass), `hand_rolled_stack`
  (`flex flex-col gap-4` → `lc_stack gap: :content`), `hand_built_widget` (`<details>`, `<dialog>`, `role="tablist"`,
  `popover` → the helper), `page_event` (`turbo:load` → `lc:arrive`, `turbo:before-visit` → `lc:leave`; an error under
  TypeScript) and `hidden_class` for an inline `display: none`. A script that selects a class no markup renders is
  `stale_selector`, and `.open`, `.active` and `.is-*` as state are `state_class`. A focus outline an app restates is
  `focus_restated`. wariwari: `bin/house-rules:214-217` (`FOCUS_RING_OWNERS`) and its check at `:224` → delete them,
  and add `"views:app/views/groups/_walica_import_prompt.html.erb:focus_restated:focus-visible:outline-none"` with its
  reason to `config.lostcoords_ui.allow` (the one restated outline the kit's check finds there).
- `lc-check` prints nothing on success, and `oxc-parser` is a dependency of `@lostcoords/ui` (a peer before), so
  nothing else is installed for it.


- Japanese (B44). `--font-sans: "<brand>", …` set in your tokens → add `--font-latin: "<brand>"`; Japanese text replaces
  `--font-sans`, and `--font-latin` is what leads it (wariwari `tokens.css:14`, sagyocafe `tokens.css:182`; shirabe sets
  `--font-japanese` itself and is unchanged). A layout `<html>` with no `lang` → `lang="<%= I18n.locale %>"` (shirabe's
  mailer layout; `html_lang` finds it). `<em>` in Japanese text is a dot, not an italic (shirabe, 13 hits of `<em>`, `<i>`
  or `italic`): check the look, or write `font-weight` where you meant a heavier word.

#### TypeScript

- tsf (T3): `import { Button, ... } from "tsf/ui"` → `import { LcButton, ... } from "@lostcoords/ui/jsx"`.
  Each helper is its Ruby name in PascalCase: `Alert` → `LcAlert`, `ButtonLink` →
  `LcButtonLinkTo` (its `href=` → `url=`), `IconButtonLink` → `LcIconButtonLinkTo`, `Toggle` →
  `LcSwitch`. Options are camelCase props (`iconPosition`, `inputAttributes`); `Button loading` →
  `busy`. `toastEvent({ description })` → `toastEvent({ message })` sent as `lc:toast`;
  `closesDialog(id)` → `closesDialog()`. tsf's `ui:` texts → `uiMessages`, and
  `connectFrameworkText(frameworkText)` once where the ui is set up.
- tsf (B42): an app that imports the kit's `SAFE` as a type (`import type { SAFE }`, a `unique symbol` that tsf's `Html` copied)
  → drop the import. The marker is `Symbol.for("lostcoords.html")`, set with `Object.defineProperty` on the prototype of the
  runtime's `Html`; the type is `SafeHtml` (`value`, `toString()`), which every `Html` already has. Find
  `typeof KitSafe` or `get [SAFE]()` in an `Html` → delete them. `SAFE` is a `symbol` now, so `{ [SAFE]: string }` is
  `Record<symbol, string>`, or `isSafeHtml(value)`. `connectLocale` takes the request's locale as it is (`ja-JP`):
  find a fallback to `locale.split("-")[0]` before it → delete it. Find `query: Object.fromEntries(params)` in a
  `connectHost` getter → `query: queryOf(params)`, which keeps `?tag=a&tag=b`. `Host.query` is `Query`
  (`Record<string, string | string[]>`). To type htmx attributes, merge into the kit's:
  `declare module "@lostcoords/ui/jsx" { interface HtmxAttributes { "hx-swap"?: Swap } }`. An `LcAlert` whose text
  came after an element no longer moves it before: each run of text is a message paragraph where it stands.
  An app tests a local kit build with `bin/build npm --output tmp/npm-ui`, then `bun link` (the README's Development
  section), as a `file:` copy is not refreshed.
- tsf (B22): `bunx lc-check` (or `checkViews({ root })` in a test) holds the app's views to
  the kit's rules; kimeyo's old `tsf/ui` names are not read until they are `Lc*`.
- tsf (B21): props are checked by the compiler, so `tsc` finds what was a run-time error. A prop a
  component doesn't have is an error with TypeScript's own "did you mean" (`iconPostion` →
  `iconPosition`); `icon` is an `IconName` (a string variable → `as IconName`, or a literal); a
  time is a `Date`; `url` of `LcButtonLinkTo` and `label` of `LcIconButton` are required.
  `lcMenuTriggerAttributes` and `lcPopoverTriggerAttributes` are plain functions to spread, not
  components, so `<LcMenuTriggerAttributes>` → `lcMenuTriggerAttributes({ ... })`. Run `bin/typecheck`
  or your own `tsc` over your views.

- tsf (B27): `@lostcoords/ui-tsf` is gone: import everything from `@lostcoords/ui/jsx` (`import { LcButton, toastEvent } from "@lostcoords/ui/jsx"`),
  and delete the `@lostcoords/ui-tsf` dependency. A tsf app writes these two lines once in its setup, where it set up the ui:
  `connectLocale(() => request.locale)` (instead of `connectFrameworkText(frameworkText)`) and
  `connectHost({ ... })` → `connectHost(() => ({ path: request.path, query: request.query, catalogPath: "/emoji/catalog.json" }))`.
  Both take a getter the kit calls at render time, on every use, so it may read tsf's per-request store. tsf's `Html` and the kit's
  carry one marker, `Symbol.for("lostcoords.html")` (the string to write as it is), which tsf's runtime honours: nothing wraps a component.
  A part is a static member of its component, written as a child, and the main content is the children:
  `{(d) => d.close({ label: "Cancel" })}` → `<LcDialog.Close label="Cancel" />`,
  `tabs.panel({ label: "One" }, "x")` → `<LcTabs.Panel label="One">x</LcTabs.Panel>`,
  `table.select_all({ matching: 40 })` → `<LcTable.SelectAll matching={40} />`,
  `lcAlert({ message: "…" }, (a) => a.actions(…))` → `<LcAlert>…<LcAlert.Actions>…</LcAlert.Actions></LcAlert>`
  (a part is its name in PascalCase, its positional arguments props, and a part outside its component fails when rendered).
  `uiMessages` and `tsfKey` are gone: the kit keeps its own text, and `import { ja } from "@lostcoords/ui/locales"` is a pack an
  override spreads: `connectLocale(getLocale, { ja: { ...ja, dialog: { ...ja.dialog, cancel: "やめる" } } })`. Find `lcButton(props, content)` and the other builder functions and replace them with the components;
  find `locale()` and `translator()` and replace them with `connectLocale`; `respell` and `KitError` have no replacement, as the errors speak
  TSX only. `@lostcoords/ui/html` is `@lostcoords/ui/jsx`, and `jsxImportSource: "@lostcoords/ui"` works through
  `@lostcoords/ui/jsx-runtime`. `packages/ui-tsf/types.fixture.tsx` is `packages/ui/jsx/types.fixture.tsx`.

#### Corrections to 0.25.0's checklist, for an app still on 0.24

- Deleting `--lc-motion-quick` from your tokens → delete an alias of it too (sagyocafe
  `--motion-quick` in `tokens.css`), or `bin/house-rules` reports an unused token.
- An app that lists its components in `config.lostcoords_ui.components` and uses `form.file_field`
  → add `lc_file_drop` to the list (shirabe).
- shirabe's restated tokens are at `application.css:236,276,282` and `palette.css:33,34,36` (and
  `--accent-foreground`), not the lines 0.25.0's entry names.
- Performance (B48). A stretched `lc_link` in a card → `lc_card(variant: :interactive)` around it (the card's hover, focus ring and
  raised controls no longer come from a `:has()` over the card; a plain card with a stretched link loses its hover). A destructive
  or invalid card edge that set `--lc-card-edge` or `--lc-card-edge-width` → set `box-shadow` on the card. `assert_lc_stylesheet`
  reports a new finding, `has_target`: a `:has()` in a selector whose target is a bare tag or attribute (`.card:has(.x) a`) makes
  Chromium restyle the card's whole subtree on any change inside it; set variables on the `:has()` element, or key the target
  by a class. wariwari: `app/views/imports/_review.html.erb:102`
  (`has-[input:not(:checked)]:[&_[data-row-text]]:text-muted-foreground`, read by `:109,110`) → a variable set on the row, or
  a class on the `data-row-text` elements.


### Changes

- `Lostcoords::Ui.controllers` lists the controllers the kit ships, each identifier with its logical asset path, so
  an app's own registry or preload reads it instead of the gem's files on disk.

- Phone sheets, rebuilt from a study of how UIKit, Material, Vaul, Base UI and React Aria do them (S2): `lc_sheet`, `lc_dialog` below `sm` and `lc_snap_sheet`. A sheet sits on the bottom edge in CSS, and its surface goes on for a screen's height under that edge, so a pull past its top, the keyboard under it or a browser's toolbar folding away shows more sheet and never the page; before, a short sheet pulled up left the page showing under it and a second shape where it had been. A pull past the top stretches a sheet 56px at most, however far the finger goes (it was the screen's height less the sheet's, and 120px on a snap sheet). The edge is the top's alone: no hairline down the sides of a surface as wide as the screen. The on-screen keyboard lifts a sheet: iOS and Android lay the keyboard over the page and say so only in `visualViewport`, so a sheet stands on the keyboard with its footer, is no taller than what the keyboard leaves (`data-keyboard` on it meanwhile), takes its large detent if it has one and returns to the one it had, and scrolls the focused field clear of its sticky header and footer; a snap sheet does the same while a field in it has the keyboard. A tap on a field is the browser's own again (the scripted focus that moved the field off-screen is gone), and a drag no longer blurs the field. `lostcoords/ui/helpers/keyboard` is new, with `keyboardInset()` and `watchKeyboard(callback)`, for a bottom-fixed surface of your own. The docs show the three rests of the snap sheet (peek, half, full), moving it from your own controls and events, two rests, and a form over the keyboard. No markup, option, event or name changed.
- Renderer drift, first slice (W1): the class each option adds to a component's root, and the root's slot, are now data in
  `spec/components/*.yml` (`root:` and `modifiers:` rows: option, then `omit:`, `when:`, `prefix:`, `name:`), read by one
  Ruby reader (`lc_root`, `lc_element`, `lc_wrapper`) and one TypeScript reader (`rootAttrs`, `wrapper` in
  `packages/ui/jsx/root.ts`), so the two renderers can no longer disagree about a modifier. 27 components moved (stack,
  inline, split, columns, container, section header, card and glass are now only their table; badge, alert, pager,
  spinner, separator, prose, progress, empty state, link, text, heading, skeleton, row link, field, list group, list item,
  kbd, button and select trigger keep their own content and read the class from the table). The HTML is unchanged
  (`expected/` has no diff). Hand-written lines in `app/helpers/lostcoords/ui` went from 4,507 to 4,497 and in
  `packages/ui/jsx/components` from 8,746 to 8,564 (plus 77 in `root.ts`); default-omitting branches (`unless size == :md`,
  `size === "md" ? null : size`) fell from 95 to 73 in Ruby and from 56 to 32 in TSX. `lc_button_root` (private) takes the
  look as a hash. An ejected copy of one of these components keeps its root class and modifiers in its copy of the spec.
- Hover looks show only on a device that hovers (D2). A phone keeps :hover on the element a tap lands on until another is
  tapped, so a tapped button stayed lifted and filled darker. Every :hover in the kit's CSS is now inside
  `@media (hover: hover)` or `@variant hover` (buttons, cards, rows, links, fields, tables, file drop and the rest), and
  press feedback (:active) still shows on a tap and then releases. A toast pauses for a mouse pointer only, no longer for
  a tap. The house rules fail a bare `:hover` in `packages/ui/css`; in your own stylesheets, wrap one the same way.
- lc_carousel counts every press: while a scroll runs, previous, next and the arrow keys count from the slide it heads to and the scroll retargets, so quick presses each move a slide. The dots and counter follow the target at once, the live region reads the slide the presses end on, and a swipe, wheel or touch on the row takes the scroll over again (D4).
- A combobox's list keeps its side of the field as results come and go (D5): the side is chosen for the list's
  full height, so near the bottom of a phone screen it no longer jumps from above the field to below it when a
  query returns fewer options. `place()` takes `reach: true` for this.
- Each fact is tested once (B34): the helpers' tests are cases and `spec/errors.yml` rows both renderers run, the
  behaviour of the widgets is `interactions:` in the case files, run under Turbo and htmx, and `COVERAGE=1 bin/test`
  and `bin/mutation` measure what the tests hold. App-facing: `LcAlert` with no message, title or children throws, as
  `lc_alert` does, and `lc_button_link_to` and `lc_link` list `block` among their arguments (it replaces `content`),
  so the TypeScript signature reads the first argument as the url when a block gives the content.
- htmx parity (B46, TypeScript): everything that ran only under Turbo now runs under htmx. A form's request is heard by the kit's modules as Turbo's submission is (`helpers/hosts/htmx/submissions`), so `<LcFormWith optimistic>` shows its change and puts it back with a toast and Retry, `autoSubmit` sends and waits for the request in flight, `warnUnsaved` and `draft` stop asking once the form saved, and `data-lc-dialog-close` closes its dialog. `warnUnsaved` also asks before a boosted link or `host.visit` and before Back and Forward (it holds htmx's fetch of the page, and steps the history back while the question is open); `beforeunload` already asked. A form's write carries an `Idempotency-Key` (the same one while it went unanswered), a second submit while the first runs is dropped, a 409 with `Lc-Failure: processing` is sent again once, `data-lc-slow` shows after 10 s, a request ends after 40 s as a timeout (`data-lc-timeout` changes it), and the failure toast has Retry (through `htmx.ajax`) or Reload for an expired session. Live validation already ran on htmx; it has a spec now. `lc_view_transition_meta_tag` (`<LcViewTransitionMetaTag>`) swaps a boosted visit under a view transition: the new `lc:visit` signal carries the visit and its link, `view_transition` listens to `lc:visit`, `lc:leave` and `lc:arrive` instead of Turbo's events, and the htmx host runs the leave and render inside `htmx:before:viewTransition`. An error answer that htmx swaps into the page is still not reported: give the form `hx-status:5xx="swap:none"`. The docs' Forms, Errors and Requests guides, and the htmx page, have TypeScript examples; `bin/docs-examples` renders each and holds it to the attributes it should write. Not possible on htmx: lazy and modal frames, Turbo streams and the stream-disconnect refresh (no frames or streams), and Rails' server concerns (`saves_once`, `RequestFailures`, `lc_rate_limited`).
- Host parity, the docs (B47, TypeScript): `@lostcoords/ui/testing` gives Playwright tests the page budgets (`assertPage`), the work budgets (`assertPageWork`, `assertWork`, `traceWork`, `waitForFrames`) and two waits, `started(page, { entry })` for the kit's behaviours and `settled(page)` for animations, with types; the budgets are the gem's own `lib/lostcoords/ui/test/*.mjs`. The Motion, Performance, Fast pages, Testing and Errors guides give TypeScript its own section where it had a note that the section was Rails only: `bunx lc-check` for the motion and stylesheet checks, a `--metafile` preload list for the bundler's chunks, the budgets and waits above, a reconnect-and-refetch for htmx's SSE streams, and error pages for a TypeScript server. A host-only section says why in the other host's note (`reason:`). Still Rails only, each with its reason: `assert_lc_components` (a TypeScript app imports the whole stylesheet) and `bin/host-check` (it runs the kit's Rails apps against a checkout).
- Host parity, the rest (B48, htmx): a polled frame whose answer the server redirected goes to that page, as Turbo's frame-missing does (`data-lc-poll-visit` stays Turbo's: an htmx frame's answer is only its content); a link with htmx's `hx-preload` (extension `htmx.org/dist/ext/hx-preload.js`) starts its request on press and the click takes that answer; a swap that empties or removes an open dialog that arrived closes it through its exit first; with htmx's SSE extension, `<html>` carries `data-lc-stream-disconnected` once a source has been down for 3 s, and the Errors guide's reconnect-and-refetch example is a browser spec. `stream_sync` split into a core and a half per host, so `lostcoords/ui/helpers/stream_sync` loads under htmx too.
- Performance (B48): the docs' example frame (a card with the code block beside the preview) exposed `:has()` rules that made Chromium restyle a whole card on every mutation inside it (a table's row selection took 2,500 restyles instead of 20). The kit's `:has()` rules now set variables on their subject or key their target by a class (`lc-list-item--link`, `lc-card--interactive`), and `StylesheetCheck` has a `has_target` finding for the shape, run on the kit's own stylesheet by `test/stylesheet_test.rb`.
- Frames on htmx (B47): `<LcLazyFrame>`, `<LcInfiniteScroll>` and `<LcModalFrame>` render htmx's own attributes (`hx-get` with `hx-trigger="revealed"`) around the kit's markup, and the htmx host gives them what a Turbo frame has: `aria-busy`, `complete`, the failure message with Try Again, two retries by itself after a 5xx or no answer, polling (`poll`, with the poller's waits and backoff), a list's status, page count, focus and `lc-infinite-scroll:load`, a 204 that ends the list, and a dialog that opens as it arrives. A spec's `hosts:` says what Turbo's and htmx's markup differ in, and the conformance cases compare the rest. The htmx host no longer swaps a 5xx into the page while the layout has the request toast region, so a form needs no `hx-status:5xx="swap:none"`. A poll's redirected answer, the modal link's press-time prefetch, a swap that empties an open dialog and a stream that is down for 3 s (`data-lc-stream-disconnected`) follow in B48.
- The two renderers are fuzzed against each other (`packages/ui/jsx/fuzz.test.ts`, Ruby through
  `bin/spec --serve`), and the differences it found are fixed on the TypeScript side: `LcFormWith`
  needs a `url`, `LcNavList` reads the host's path when it has no `currentPath`, `LcThemeSwitcher`
  without `name` writes `lc-theme-1` (not `null`), a toast's reading time ignores HTML entities, a
  limit of `0` on `LcFileDrop` and `autoSubmit` on `LcForm` counts as given, as in Ruby. In Ruby,
  `lc_textarea` raises when a block and `value:` are both given, and `lc_list_row` takes `as: "div"`
  as it takes `as: :div`. `LcCombobox` no longer types `children` (it never took them).
- Docs for both hosts (B37): Installation's TypeScript path is `bun add @lostcoords/ui htmx.org`, two getters (`connectLocale`, `connectHost`), the htmx host in the browser entry and `bunx lc-check`, for any server that renders JSX. New pages: Agents, Accessibility, Strings and languages, JavaScript (Stimulus, overlays, hotkeys, In view and the JavaScript API, moved from Turbo, which is now "Turbo") and Rules (from `rules.json`). Events lists what sends `lc:leave` and `lc:arrive` on Turbo and on htmx. Testing is "Checks and testing", with `lc-check` beside each Rails check, and what only Rails or Turbo can do is a Rails section. An example that needs Turbo says "Turbo only" with the reason in its TSX tab.
- Japanese is first-class (B44). Kana and kanji draw in a Japanese face whatever the browser's language: monospace text (`code`, `pre`, the code block) names Hiragino, Yu Gothic, Meiryo or Noto Sans JP ahead of its `monospace` (a generic family answered with Osaka-Mono), and an English passage inside Japanese text keeps the app's Latin face instead of Hiragino's wider one. `--font-latin` is the app's own Latin face for Japanese text: wariwari and sagyocafe set `--font-latin: "Manrope"` beside their `--font-sans`, which Japanese text replaces (`--font-japanese-faces` is the Japanese half, for an app that builds its own stack). In Japanese, `<em>` is a dot over each character (`text-emphasis: filled sesame`), not a slant, nothing is synthesized in italic (`font-synthesis-style: none`, a blockquote's italic is gone) and a quote takes 「」; `line-break: strict` covers every Japanese text and short text (a heading, a label, a button, a badge, a toast, a table header) breaks between phrases (`word-break: auto-phrase`); paragraphs and lists set a quarter em between kanji and Latin (`text-autospace: normal`; the browsers' own default is none); an eyebrow in Japanese tracks 0.02em. Every key press an input method owns (`isComposing`, or Safari's keyCode 229) is ignored by every controller, the menu, tabs, arrows, confirm phrase and copy fallback, and Escape over a composition no longer closes the dialog, popup or combobox around it through its close watcher; an app's own handlers of Enter, Escape and the arrows skip them the same way (`import { composing } from "lostcoords/ui/helpers/composing"`). A character count counts graphemes (an emoji or 𠮷 is 1; `maxlength` counts UTF-16 units and Rails' `length` code points, see Strings and languages). Search, the combobox and type-ahead fold katakana into hiragana, so かふぇ finds カフェ. A number field (`numeric:`, `inputmode` numeric or decimal) rewrites full-width digits (１２３) as ASCII once typed. A file size is written in the page's `lang`, not the browser's. `assert_lc_views` and `lc-check` report an `<html>` without `lang` (`html_lang`): shirabe's mailer layout.
- Fixes from kimeyo's move (B43). `@lostcoords/ui/helpers/*` and `controllers/*` ship `.d.ts` files, made by tsc from the modules' JSDoc (`any` where a module has none; `openDialog`, `closeDialog`, `registerDialog`, `showDialog` and `motionToken` are typed), so an app's tsc stops failing with TS7016: delete a `declare module "@lostcoords/ui/helpers/..."` shim (kimeyo `app/javascript/kit.d.ts`). `lc_checkbox` and `lc_radio` take `variant: :chip` (`LcCheckbox`, `LcRadio` in TypeScript): a pill of the label alone, in a toggle's look, filled `--primary` when chosen, the input kept for the keyboard; a choice group of chips wraps in a row. A chip takes no hint, error or block. `[data-slot="dialog-footer"]` is sticky at the bottom of a phone's sheet (the sheet's fill, safe-area padding), so a long body no longer scrolls the actions away: find a `sticky bottom-0 ... bg-background pt-3 pb-3 sm:static` class on a `Footer` → delete it. `--font-japanese` starts with `ui-sans-serif, system-ui` and names Hiragino Sans after it: a Japanese line's digits, yen signs and Latin came from Hiragino's own Latin, about 12% wider than the system font's, so "ディナー ¥501〜¥1,000 · 渋谷駅" ran 13px longer and wrapped on a phone row. An app that sets `--font-japanese` itself is unchanged.
- Fixes from tsf's adoption (B42): the built package's features were all dropped. `bin/build npm` rewrites each `lostcoords/ui/...` string to a path relative to its file, so `features.js` named its modules `./x.js` and `hosts/controllers.js` `../x.js`, no loader matched, and the htmx host never loaded the dialog opener, panels or hotkeys. A module is known by its file's name (`idOf` in `helpers/features.js`), and `test/browser/htmx/built_package.spec.js` bundles the entry from `bin/build npm`'s output, with no alias, and opens a dialog and a menu and gets a toast. `Html`'s marker is a prototype property, not a typed member, so another runtime's `Html` is assignable with no import; `SafeHtml` and `isSafeHtml` are exported and `interop.test.ts` writes a foreign class. `HtmxAttributes` is an interface an app merges its `hx-*` types into. `t()` falls back `ja-JP` → `ja` → `en`. `LcAlert` keeps its children in order. `Host.query` takes repeated names (`Query`, `queryOf`). The docs' TypeScript signatures are JSX with the parts listed (`<LcDialog id title ...>` with `<LcDialog.Close />`), and the npm package ships `doc/`. `LcToggleGroup` has no `multiple`, as `lc_toggle_group` is a radio group.
- Checks from one table (B32): `spec/view_check.yml` holds each finding once, with its rule, message, hosts, severity and a
  bad and a good fixture per host; `bin/spec` writes Ruby's and TypeScript's rule data from it, the README's rule numbers
  and `lc-check`'s, and `test/view_check_table_test.rb` and `table.test.ts` run each pair on both hosts. MotionCheck and
  StylesheetCheck's built-CSS rules (`universal_has`, `unkeyed`, `root_has`, `busy_ancestor`) run in `lc-check` too
  (`stylesheet:` in `lc-check.config.ts`), `assertPage` is in `@lostcoords/ui/check/page_budget.mjs`, the `restyle` rule sees
  `.lc-app-header .lc-nav-list [aria-current="page"] { color }`, and `unpublished` skips an `lc-` name in prose.
- Removed (B39): `Lostcoords::Ui::Deprecation`, the deprecator, `warn_deprecated`, `deprecated:` in spec and component, the
  contract's `deprecations`, the `allow:` keyword of the four assertions, `stylesheet_allow`, `motion_allow` and the
  `state` export of `@lostcoords/ui/jsx`.
- Glass is one frosted material on every surface (B38). In dark a bar (the app header, the dock, a glass button) is the page frosted, `--lc-glass-bar-fill` `--background` at 78%, and a floating surface (menu, popover, picker, toast) is a step above it, `--lc-glass-float-fill` `--accent` at 84%; both take a 10% white edge, 1px all round, a 3% top rim that no longer reads as a line (it was an 8% rim over a 12% edge, a 2px band on a transparent bar), and 140% saturation. The fills are 78% and 84% because 72% and 78% put a muted label at 3.9:1 over pure white; these hold 4.5:1. Light keeps its fill and edge, loses the second inset ring and softens the top rim to 30%. A menu's own differences are its opaque hover and, on phones, a solid fill. The menu and picker's dark overrides (94% fill, 7% edge, 120% saturation) are gone, and `--lc-glass-menu-edge` and `--lc-glass-menu-rim` follow the shared edge and rim. New: `--lc-glass-bar-fill`, `--lc-glass-float-fill`. Nothing removed.
- Swatches (B40): `lc_swatches` / `<LcSwatches>` is a group of round colour radios named by their colours (`label:`, `name:`, `colors: { "Navy" => "#1f3a5f" }`, `value:`, `inks:`); `avatar_upload: true` wires it to `lc-avatar-upload#color` inside an `lc_avatar_upload`. An app that hand-builds colour radios for an avatar picker can use it. The docs' palettes stay docs-only: the Theming page shows each one's CSS to copy, generated from the docs' stylesheet, and the examples that need the app's `photo-credit` and `share-picture` controllers show their JavaScript.
- Rules and AGENTS per host (B36): the kit's rules have one source, `packages/ui/rules.json` (in the npm package), with each rule's Rails and TypeScript spelling, the check that holds it and its guide. The README's rules, `doc/agents/rails.md` and `doc/agents/typescript.md` (each under 8 KB) are rendered from it by `bin/spec`. `bunx lc-check --agents [path]` writes the TypeScript block into AGENTS.md, with the markers the Rails generator uses so a switch of host replaces it, and `--agents --check` fails while the block is stale or missing. `Lostcoords::Ui.npm_version` maps a gem version to npm's.
- Docs (B35): one host choice (`<html data-host="rails|typescript">`, kept in localStorage, `?host=typescript` deep-links, the old `tsx` value carries over) is set by each example's Rails and TypeScript tabs and by a host picker on Installation. `showcase/_source_code` takes `rails:` and `typescript:` sources, `showcase/_host_section` marks a host-only section, and the navigation is in groups (Start, Foundations, Components, Patterns, Hosts, Checks and testing, Reference), with stub pages for Agents, Accessibility, Strings and languages, JavaScript and Rules. `doc/*.md` labels each host's code ("Rails:", "TypeScript:"), and `llms-full.txt` (now a redirect) is replaced by `llms-rails.txt` and `llms-typescript.txt`. Search indexes both hosts' code. `lc_choice_group` takes `columns:` (2 to 4), the choices side by side from sm up. The docs app runs the contract, views, stylesheet, components and motion checks on itself (`test/docs/kit_checks_test.rb`).
- `lc_code_block` is a kit helper again (B35b), with `LcCodeBlock` and `<LcCodeBlock.Source>` in TypeScript: source code that scrolls on its own, with a copy button and a button that shows the lines past `max_lines:`. One source has no header, only its language and the copy button as a chip over the first line (it floats, so a one-line block is its line and the inset on every side). Several sources, each `code.source "…", "Label", language:, icon:`, have a header of tabs that start at the code's inset, with the shown source's language and copy button at the end. `attached: true` joins a block to a preview inside a card with no padding, and `copy: :hover` shows the copy button while a pointer is over the block or focus is in it. Its strings (`lostcoords.ui.code_block.*`) are the kit's, in English, Spanish and Japanese, and its controller is `lc-code-block` (tabs reuse `lc-tabs`).
- An icon of an app's own is an SVG file in `app/assets/icons`, and any helper that takes an icon name takes its name (`lc_icon "rubyonrails"`, `lc_icon_badge icon: "rubyonrails"`, `lc_code_block`'s `icon:`): drawn in the text colour, with its title, role and size dropped, and winning over a Heroicon of the same name. In TypeScript, `registerIcons({ rubyonrails })` takes the files' text once. The docs' host marks are two such files (Simple Icons, CC0), the same tile for both.
- Inline `<code>` is 0.875em of its line again: Tailwind's preflight `code` rule (specificity 0,0,1) beat the kit's `:where(code)` one (0,0,0), so it was 1em, in a mono face, and looked oversized beside the text. The kit's rule is `code:not(:where(pre code))`.
- `lc_section_header` keeps a control's height only when something else sits beside the heading, so a heading alone is `--spacing-heading` from what it titles (it was about 20px more). Inline `<code>` is an inline-block at most a line wide: a short token such as `app-header` stays whole instead of breaking at its hyphen, and one longer than the line wraps inside its box.
- `lc_radio` and `lc_checkbox` take `variant: :tile` and `icon:` (B35b): a card with no drawn control, its choice shown by the border and fill, led by an icon tile (`LcRadio`'s `icon` in TypeScript). A code block's source `icon:` draws the same tile, with the icon's own colours: an app icon file keeps the `fill` it carries.
- Docs (B35b): an example is one card, the preview on top and its code attached below. Spacing in the docs' views is the kit's semantic steps (`gap-content`, `p-group`, `py-section`), though no check flags a raw number yet. Code blocks that have a Rails and a TypeScript source are one block with a tab for each, and a press on a tab is a press on the host choice.
- JSX is the only TypeScript API (B27): `@lostcoords/ui/jsx` (was `@lostcoords/ui/html`, with `./jsx-runtime` for `jsxImportSource`) exports the
  components themselves, `LcButton({ children, ...props })` with camelCase props, and the kit's components call each other in JSX. Parts are
  static members of their component (`<LcDialog.Close />`, `<LcTabs.Panel>`, `<LcTable.Sort>`), written as children; the main content is the
  children too (`<LcAlert tone="destructive">Declined.<LcAlert.Actions>…</LcAlert.Actions></LcAlert>`), and no builder function is left but
  `LcField`'s attributes. `@lostcoords/ui-tsf` is removed (a breaking change to a package nobody had published): the Html of the kit and of tsf
  carry the registered marker `Symbol.for("lostcoords.html")`, a public contract (`SAFE`, in `bin/contract-check`), so each runtime writes the other's
  output as it is, and the htmx event helpers (`toastEvent`, `opensDialog`, `closesDialog`, `toastOob`) live in the core. `connectLocale` and
  `connectHost` take getters, called at render time. The YAML carries what the generator guessed: `type:` per free option, `type:` and
  `required:` per argument (a test holds `arguments` to `method(helper).parameters`), `as: children`, `parts:`, and `renderers:` for a component
  with no TypeScript module. `spec/errors.yml` holds each error's Ruby and TSX wording for both suites. The kit's text is
  `connectLocale(() => locale, overrides?)` with the packs at `@lostcoords/ui/locales`; one conformance runner; the Html tables are one module of
  `as const` arrays; `IconName` is read from the icon JSON. `combobox_option`, `combobox_results`, `confirm_dialog` and `toggle_group_item` have
  TypeScript modules.

- Docs (B19, LCUI-73): the site says what the kit is, one component kit for Rails with Turbo and for TypeScript with htmx. The home page, README, installation guide (a path per host), page titles and descriptions, `llms.txt`, the gemspec and both package descriptions are rewritten for it.
- Docs: each component page shows its examples in an ERB tab and a TSX tab, read from the ERB example (`DocsTsx`), with the props table and signature spelled for the tab (`iconPosition` and `"end"`, or `icon_position:` and `:end`). The reader's pick is kept in `localStorage`, set before the first paint, and every code block on every page follows it. An example TSX can't spell yet says why (`DocsTsx::DIVERGENT`). `packages/ui/jsx/docs_examples.test.tsx` renders every TSX and holds it to the HTML the ERB writes.
- Docs: `api.json` gains `adapters`, `hosts` and `features` (each feature's module, selector and the hosts that load it), and each component's `renderers` is an object: `rails` and `tsx` each with the name, signature and examples, and `tsx` with its import and its props spelled camelCase. `llms.txt` and `doc/` carry the TSX name, signature and examples.
- Docs: a TypeScript and htmx guide (`/htmx`): the install, the four ways to toast, `lc:announce`, pending, the failure toast, `hx-confirm`, upload progress, `hx-preserve`, what `every`, `revealed` and `delay` replace from `poll.js` and `lazy_frame` and what they lack, and `bunx lc-check`. The Events guide gains the htmx example in TSX.
- Menus, popovers and the panel behaviour on the convention (B31, LCUI-65): no `data-*-target` or
  `data-action` in what `lc_menu`, `lc_popover`, `lc_split_button`, `lc_dock`, `lc_menu_trigger_attributes`
  and `lc_popover_trigger_attributes` write, in Ruby or TypeScript. A button whose `aria-controls` names the
  panel opens it, a menu item's role says what a press does, and `data-lc-menu-close`,
  `data-lc-popover-close` and `data-lc-popover-row` are the three attributes an app writes. Less markup per
  menu item and trigger.
- The kit's own commands, one per job (B28; apps are unaffected, these are for working on the kit):
  `bin/test` runs the Ruby, bun and node tests by path (CI never ran `bun test`; it does now, and the
  interop test also runs against tsf's own `Html` when a tsf checkout is beside the kit), `bin/lint` also runs tsc
  (`bin/lint types`, was `bin/typecheck`) and the house rules (`test/house_rules.rb`, was
  `bin/house-rules`), `bin/build gem|npm` replaces `bin/build-gem` and `bin/build-npm`,
  `bin/browser-test` builds the htmx site itself (was `bin/htmx-site`) and `bin/ci` checks the
  working copy itself (was `bin/release-gate`).
- The kit's strings, held to the platforms' terms (B33; an app that overrides a key keeps its own text, only the defaults change). Japanese: Apple's terms win where the platforms disagree: Undo is `取り消す` (and `取り消せます。`); the skip link is `メイン コンテンツにスキップ`, leaving a page with unsaved changes asks `このページを離れますか？` and offers `離れる`, the rate limit says `試行回数が多すぎます`, the arrow keys are `矢印キー` (`上矢印キー`), the default skin tone is `デフォルト`, the photo tools say `写真を選択`, `写真を切り取る`, `写真を使用`, `ズーム`, `拡大` and `縮小`, a star rating reads `星3つ`, the page count reads `12ページ中3ページ目`, and an empty search says `結果なし`. The picker's Japanese emoji names start with CLDR's short name (39 started with a keyword such as `ボタン`), and that name is the accessible label. Spanish (Spain): the skip link is `Ir al contenido principal`, a sheet says `Expandir` and `Contraer`, the session message and the copy error use the present perfect (`Lo que has escrito`, `No se ha podido copiar`), the reorder announcements no longer need a gendered participle (`Has cogido %{item}`), the emoji count no longer reads `1 emojis` (`Emojis encontrados: 1`), and the first picker category is `Emoticonos y emociones`. English: button titles use title-style capitalization, as Apple's HIG says (`Try Again`, `Use Photo`, `Zoom In`, `Load More`, `Clear Search`); the skip link is `Skip to main content`, and `Move canceled` and `Couldn't copy` follow the kit's American spelling and contractions.
- YAML is the only declaration (B29), the kit's own tooling: the last seven components that declared
  themselves in Ruby (docs shell, in view, infinite scroll, lazy frame, module preload, split button and
  Foundations) are in `spec/components/*.yml`, and `Component`'s fallback for a helper declaring itself
  in Ruby, with `bin/spec --dump`, is gone. `bin/spec` alone writes every generated file (the TypeScript
  in `packages/ui`, the host loaders, `doc/`), `bin/spec --cases <component>` scaffolds a case file and
  `bin/spec --expected` rewrites the expected HTML; they replace `bin/host-loaders`, `bin/rails
  docs:markdown`, `bin/spec --generate` and `UPDATE_CASES=1`, and `test/generated_test.rb` holds every
  generated file current. Apps are unaffected: no helper, option or published name changed. The
  TypeScript core now also has the specs and types of those seven components.
- Shared fixtures (B30): the lists Ruby and TypeScript both need are data, and both suites run the same
  cases. `spec/cases/normalize.yml` holds the void elements, the random-id prefixes and the input/output
  pairs of the HTML normalizer (`Cases.normalize`, `normalize.ts`); `spec/attributes.yml` holds the token
  lists, the additive attributes and the merge fixtures of `lc_attributes` and `merge`.
  `bin/spec` writes `generated/tables.ts` from them, with Rails' boolean attributes read from
  ActionView. The gem ships `spec/attributes.yml`.
- `keepThroughMorph` (`lostcoords/ui/helpers/morph`) is gone from the documented modules: the kit's
  modules call `host.keep` (`lostcoords/ui/helpers/host`) themselves. No app imports it; a controller
  of yours that does → `import { host } from "lostcoords/ui/helpers/host"` and `host.keep(element, names)`.
- The TypeScript-native API (B21): the documented way to write a component is the JSX one, `<LcButton
  variant="secondary" icon="map-pin" hx-post="/x">Use my location</LcButton>`, with camelCase props and
  `children`; there are no builder functions. `bin/spec --generate` writes
  props types that hold the compiler to the element: each is the root element's own attributes
  (`generated/attributes.ts`, the tables `Html` checks at run time) plus `data-*`, `aria-*` and `hx-*`
  keys, in place of `Record<string, unknown>`; `icon` is an `IconName` (`generated/icons.ts`, from
  `packages/ui/icons`); `available_at` is a `Date`; text options are `Child`; a link's `url` is required;
  enum options stay unions, and the YAML descriptions are the hover text. Run-time errors from tsf speak TSX
  (`LcButton has no iconPostion prop; did you mean iconPosition="end"?`, `LcButton: loading was removed in
  0.24.0; use busy`; the core's keep Ruby's wording, and a `KitError` carries both). A component that reads
  the page (`LcTable`, `LcEmojiPicker`) takes it as a `host` prop, or from `connectHost`. The generator tells a
  component from a function that returns attributes by the declared return type. `bin/typecheck` (in
  `bin/lint`) runs `tsc` over the core and `packages/ui/jsx/types.fixture.tsx`, whose bad usages are
  `@ts-expect-error` lines. TypeScript 7 is a dev dependency.
- Typed builder parts (B21): every part of every component has a props type from its spec, as `DialogClosePartProps`
  or `TableSortPartProps`: the part's element's attributes, its own options, its positional arguments as names
  (`d.close({ label: "Cancel" })`, `table.sort({ label, key })`; required where Ruby requires them), and the options
  of the kit helper it renders (a dialog's close takes `lc_button`'s). The builder a block gets in tsf takes them as
  camelCase, so a typo in a part fails `tsc` with "did you mean". The spec names the parts that had no element
  (`alert.actions`, `dialog.footer`, the sheet's and picker panel's); `types.fixture.tsx` holds good and bad parts.
- `config.lostcoords_ui.allow` and `assert_lc_checks` (LCUI-85): one allowlist, one key form and a reason for every check, `stale_allow` in each, warnings acknowledgeable; `assert_lc_*(allow:)`, `motion_allow` and `stylesheet_allow` raise and say where their entries go. `lc-check` and `checkViews({ allow })` take the same `views:` keys. `bin/rails lostcoords_ui:check_stylesheet` and `check_motion` read it too.
- `lostcoords/ui/helpers/viewport` exports `atLeast(name)` (`"(width >= 80rem)"`) and `isAtLeast(name)` for sm, md, lg, xl and 2xl (LCUI-53), read from the page's `--breakpoint-*` tokens, which `theme.css` now writes out for xl and 2xl too. The `own_viewport` rule refuses a hand-written width query at any breakpoint and names them.
- Tab and sidebar switches (LCUI-86): `lc_nav_list`'s indicator switches at once, for tabs, the dock and the sidebar, instead of sliding over `inset` while the main thread renders the page that replaces the list. `slide: true` slides it for a list its links do not replace, over a `transform` (`--lc-duration-enter-sm`, decelerate, none under reduced motion, one forced layout per tap). The `id:` carry, with its layout reads in `turbo:before-render` and `turbo:before-frame-render`, is gone (`work_budget` is back to one forced layout per tap for a slide, none otherwise).
- `lc_nav_list scroll:` (LCUI-86): a link that swaps a frame sets the page's scroll in the render's own task, before the new content paints, and turns scroll anchoring off for the frame meanwhile. `:keep` (default) moves the page only when the frame's top (the row, when it is inside the frame) is above the sticky offset; `:top` always puts it there; `false` leaves it. The Turbo host sends a frame's `lc:arrive` from `turbo:before-frame-render`'s wrapped render, not from `turbo:frame-render` (two repaints later); htmx sends it from `htmx:after:swap`, so a tab swap behaves the same on both.
- Tab bars and the docs sidebar (LCUI-86): pressing the current tab again brings its section to the sticky offset (instant, as on iOS), and a bar outside its frame (a dock) takes the new section to the top. `test/browser/nav_swap.spec.js` and `docs_shell_swap.spec.js` sample a frame swap and a visit (prefetched and slow, at lg and below) frame by frame: the indicator is on its link in every frame, and `lc-scroll-keeper` already restores the sidebar's scroll as the new body connects, before paint, with no layout read in the render.
- `lc_nav_list size_until:` (LCUI-88): `size_until: :sm` (`:md`, `:lg`) is the compact row below that breakpoint and the ordinary one from it up, as `dock_until:` and `icon_only_until:` are for theirs. `size: :sm` with it raises.
- `lc_search`'s trigger label (the plain variant, and the default variant's pill from sm up) keeps to one line with an ellipsis: `not-sr-only` came after the truncation and reset it (LCUI-42). `lc_file_drop`: a long file name truncates inside the zone, its ✕ inside the dashed edge, at any width: the zone's and the list's grid columns are `minmax(0, 1fr)` (LCUI-91).
- Menu and picker glass in dark (LCUI-37): a denser `--accent` fill (94% from sm up), a fainter edge and rim (`--lc-glass-menu-edge`, `--lc-glass-menu-rim`), a hover in the panel's own colour (`--lc-row-hover-bg`, opaque so `--lc-surface` matches the row) and 120% backdrop saturation. The backdrop's values are variables now, `--lc-glass-blur` and `--lc-glass-saturate`, which any glass takes.
- `lc_copy_button icon_only_until:` centres its icon below the breakpoint: the button kept the 14px start padding a
  button gives a leading icon, so the icon sat 7px right of the middle on a phone.
- `lc_app_header variant: :bar` draws in as the page scrolls, as wariwari's header does: at the top its content
  sits on the page's line, and as the glass fades in the content steps in by the bar's padding (`lc-app-header--bar`).
  A phone keeps its padding. wariwari's `nav_bar_class` can drop its `md:ps-*` and `md:pe-*` steps, which do the
  same; they still win while they stay.
- `lc_card variant: :interactive` takes its rest fill from `--lc-card-surface` and its hover fill from `--lc-card-hover-surface`, so an interactive card can sit on the page's fill (LCUI-87). `--lc-dialog-title-leading` sets a dialog title's line height (LCUI-89). `--spacing-section` and `--spacing-region` read `--lc-section-spacing` and `--lc-region-spacing` where they are used, so `gap-section`, `p-section` and the section layouts follow a region that sets them, such as a narrow column or a container-relative `clamp(…cqi…)`; a page that sets neither looks as before (LCUI-90).
- The dialogs and the document-level components in TypeScript (LCUI-70), first as functions and now as the JSX components of B27 (`lcSheet` is `<LcSheet>`, `lcMenu` is `<LcMenu>`; only `lcMenuTriggerAttributes` and `lcPopoverTriggerAttributes` stay functions, and are in the contract): `lcSheet` (with its `header`, `close` and `footer` parts) and `lcSnapSheet` (`body`), `lcMenu` and `lcPopover` (with the `trigger` part) over one `panel`, `lcMenuOption`, `lcMenuRadio`, `lcMenuCheckbox`, `lcMenuGroup`, `lcMenuTriggerAttributes` and `lcPopoverTriggerAttributes` (which return attributes to spread, held by core tests), `lcTooltip`, `lcCollapsible` (`summary`), `lcCopyButton`, `lcThemeScript`, `lcThemeSwitcher`, `lcThemeColorMetaTag` and `lcHotkeysDialog`, each held to its cases. `lcDialog` builds on `sheetDialog` and the sheet's `close` instead of repeating them. They write what the Ruby helpers write, `data-lc-menu-target` and `data-action` included, until the menu's own conversion. Left to the host: `lcThemeScript`'s `nonce: true` is the request's nonce, so here `nonce:` is a string or none, and `lcThemeSwitcher` needs a `name:` (menu and segmented), since Rails numbers the radios within a render. `lc_modal_frame` is Turbo's and has no TypeScript renderer: on htmx a dialog with `open:` arrives in whatever element `hx-target` names and opens itself. `LcConfirmDialog` is the dialog the host's confirm opens.
- `Component#check` reads a list of strings as the list of symbols a value may be, so `detents: %w[medium large]` works as a case or a JSON body gives it. `formButton` in the TypeScript core writes Rails' order for `button_to` (`_method` before the button, params and the token after it) and `autocomplete="off"` on the token alone.
- htmx: `lc_confirm_dialog`, a held toast (`after_refresh:`) and the announcer's live nodes carry `hx-preserve` beside `data-turbo-permanent`, so they survive a body swap as the same elements (the htmx project checks the dialog across a boosted visit).

- ViewCheck for TSX (B22, `packages/ui/check`): `checkViews({ root, allow, own, exclude, rules, include })` and `bunx lc-check [root]`
  (exit 1 on a finding; `lc-check.config.ts` holds `allow`, `own`, `exclude` and `rules`) hold an app's `.tsx`, scripts
  and stylesheets to the rules `ViewCheck` holds its ERB to, with the same rule keys, messages and `allow` keys as
  the Rails check's `config.lostcoords_ui.allow` (`views:path:rule`, `views:path:rule:token`, `views:path:line:rule`, a RegExp, each
  printed in the finding's `(allow: "…")` hint, with a reason; a stale entry is a finding). A JSX element is read as the
  helper call it is (`<LcButton>` is `lc_button`, its options, element and classes from the core's generated specs, so an
  intrinsic `<div class="lc-card">` is a hand-written kit class); intrinsic elements get the web rules (alt and size,
  labels, placeholder-only labels, input type, autocomplete, tabindex, paste, viewport, icon-only names). The kit's
  names are `packages/ui/check/generated/kit.ts`, written by `bin/spec --generate`. It is Bun's, and needs `oxc-parser`
  (an optional peer of `@lostcoords/ui`). Left to Rails' `assert_lc_views`: the ERB-only checks (`form_with` builders,
  `tag.input`, `f.select`); the Chromium stylesheet check (`assert_lc_stylesheet`) stays Ruby.
- `spec/cases/<component>.yml` and `spec/cases/expected/*.html` (LCUI-57): the inputs every markup
  implementation is held to and the normalized HTML Ruby writes for them, for the 55 markup-only
  components (each option and value at least once) and for dialog, tabs and combobox with their
  parts. `test/conformance_test.rb` holds the Ruby helpers to them and fails for a `needs: markup`
  component with no case; `bin/spec --cases <component>` writes a starting file, and
  `UPDATE_CASES=1 bin/test test/conformance_test.rb` rewrites the expected HTML after a change that
  is meant. The 55 markup-only components' options and names moved to `spec/components`.
- `@lostcoords/ui/jsx`, the TypeScript markup core (LCUI-66, 68, 69, 71, 72): an `Lc*` component for each Ruby helper (`<LcButton>` for `lc_button`), written as JSX, that writes the HTML the Ruby helper writes. It covers the markup-only components, dialog, tabs and combobox with their parts, the toasts and simple controllers (`LcToast`, `LcToggle`, `LcToggleGroup`, `LcDock`, `LcNavList`, `LcToc`, `LcCarousel`, `LcInput`), the pickers and search (`LcSearch`, `LcPickerPanel`, `LcCombobox` inside `LcField`, `LcEmojiPicker`), and the forms and files (`LcFormSteps`, `LcStepper`, `LcReorder`, `LcFileDrop`, `LcAvatarUpload`, `LcTable`, `LcFormWith`, `LcTagInput`). What Rails keeps in a request, a form builder or a token is a prop or comes from `connectHost` (`host.path`, `host.query`, `host.emojiName`, `host.catalogPath`). `toastEvent` (`lc:toast`, `message`, no `target`), `opensDialog` (`data-lc-dialog-open`), `closesDialog` (`data-lc-dialog-close`) and `toastOob` write the htmx side. `bun test packages/ui` renders every case of `spec/cases` through it and compares the result with `spec/cases/expected`; it is a 60-line string-rendering JSX runtime (each file carries its own `@jsx h` pragma, so a renderer's tsconfig cannot change it), with `lc_attributes` and Rails' `tag` in TypeScript, `t(key, values)` over the kit's locales, and a validator with `Component#parse`'s errors, "did you mean" included. The package ships the sources (`jsx/`).
- A component with a controller says `cases: required` in its `spec/components` file, and `test/conformance_test.rb` requires its cases and each option and value, as it does a markup-only component's. A case's `content` can call another helper (`- { helper: lc_combobox, props: {...} }`), so a control's context in its field is held in both languages. `lc_nav_list` takes `current_path:`, the path a link with `current: :auto` compares its URL with (the request's path by default), which is how `LcNavList` and `LcDock`'s `nav` know the page. The htmx project's `pickers.spec.js` holds search, the emoji picker and a combobox in a field.
- `bin/spec --generate` writes `packages/ui/jsx/generated` (the props types, the options each helper takes with their values and defaults, the removed options, each helper's positional arguments, `Html`'s attribute tables and the locales) from `spec/components` and `config/locales`; `test/typescript_test.rb` fails when it is stale. api.json lists `typescript` under a helper's `renderers` once its component's module exists in `packages/ui/jsx/components`, which is when its cases pass.
- The htmx work budget runs `stress/tabs` again: sixty tabs were never slower, the probe counted a hidden node's
  `::before` and `::after` boxes as nothing and a segmented track's thumb is one.
- The host interface in the modules (LCUI-60, LCUI-80): `dismiss_stack`, `dialog`, `copy`, `theme`, `focus`,
  `avatar_photo`, `list_motion`, `toast_hold`, `features`, `autosubmit`, `dialog_openers`, `modal_frame`,
  `unsaved`, `optimistic`, `upload_progress` and `requests` no longer name Turbo: they listen for `lc:leave`
  and `lc:arrive` and keep attributes through a morph with `host.keep` (and `host.keepIf`, `host.watch`).
  `helpers/hosts/turbo.js` holds Turbo's own (its events as the signals, `Turbo.visit`, the address, the
  confirm and the `lc_announce` stream action), and the Turbo half of each split module is
  `helpers/hosts/turbo/<module>.js`, loaded with the module. `lc:leave` has a `kind` (`unload`, `cache`,
  `render`, `frame`, `morph`) and `lc:arrive` adds `render` and `stream`, and `host.action` says how the page arrived. `lc:leave` is not sent for
  `turbo:before-visit` (a visit may be cancelled; the cache and the render are the leaves). A page morph
  signals only the elements a module watches. `bin/house-rules` fails on `turbo:` or `Turbo.` outside
  `helpers/hosts/` and Turbo's own modules (`poll`, `lazy_frame`, `stream_sync`, `validate`,
  `view_transition`, `modal_prefetch`, `module_preload`). `index`: no growth beyond `host.js` (72,794 B,
  26,111 B gzip measured).
- `lc_combobox` is an `LcController`: its options are plain attributes, its parts are slots, and the field asks the server for `src:` itself (one retry with jitter, `lc-request:failed` with `attempts`, the popup's own note and no toast), as `lc_search` does. `lc_combobox_results` still answers in a `<turbo-frame>`.
- `lc_search`, `lc_emoji_picker` and `CatalogPicker` are `LcController`s: parts by slot, options as plain attributes (`errorText` for the failure note), no document listeners of their own (`pageLeaving`), the emoji picker's listeners from one `static on` in place of its `heard` switch. `lc_search` and the combobox share `fetchHtml` (`helpers/request_failure`). `helpers/lazy_controllers` reads the shortcut from `data-<identifier>-shortcut` and finds the trigger and the shortcut hint by their slots. `CatalogPicker` publishes its parts as getters, and the emoji picker `custom`.
- `lc-file-drop` on `LcController` (LCUI-64): its limits are `data-lc-file-drop-*` options, its error, list and row template are the slots `file-drop-error`, `file-drop-files` and `file-drop-template`, and the zone listens for its own events.
- `lc-form-steps` on `LcController` (LCUI-64): the opening step is `data-lc-form-steps-current`, Back, Next and the stepper links are heard by their slots, `invalid` in the capture phase as before, and a page morph reaches it as `lc:arrive`.
- `lc-reorder` on `LcController` (LCUI-64): the options are plain `data-lc-reorder-*` attributes, the list hears pointer, key and focus events by its slot (a list inside a row of another answers only its own handles and rows), and the state of a pointer drag is `press`, since `drag` is now the option.
- `lc-avatar-upload` on `LcController` (LCUI-64): the crop, the pick and the drop are heard by slots on the controller's element, the wheel listener still cancels the page's scroll, and the options are plain `data-lc-avatar-upload-*` attributes.
- `lc-sheet` and `lc-snap-sheet` on `LcController` (LCUI-63): the sheet's options are plain `data-lc-sheet-*` attributes, its grabber and the snap sheet's handle and body are heard by their slots, and the snap sheet's hand-over to the next page's sheet is an `lc:leave` of kind `render` (which now carries `renderMethod`). `helpers/drag.js` is unchanged. The flaky `snap_sheet.spec.js` (LCUI-84) waited on the wrong announcement: it cleared the live region before the last rest's announcement had landed.
- `lc-table` on `LcController` (LCUI-64): rows are the checkboxes in the `table-select` cells, found again when rows are added or removed (a mutation observer, where Stimulus told the controller of each target), and a morph or frame render reaches it as `lc:arrive`.
- The browser floor is Safari 17.5, Chrome 122 and Firefox 130. Firefox 130 has `<details name>`, so a collapsible group no longer carries a script fallback for Firefox 128 and 129 (14 lines of `helpers/collapsible.js`), and the Browser support guide no longer lists `@starting-style` and `<details name>` as newer features.
- `@lostcoords/ui` on npm (LCUI-56): the kit's CSS (`@lostcoords/ui/css`), its Stimulus controllers
  and helpers (`/controllers/*`, `/helpers/*`), the icons (`/icons`) and the page and work budgets
  (`/check/*`) for apps that are not Rails, built by `bin/build-npm` with each `lostcoords/ui/...`
  import rewritten to a relative path. The version is the gem's (`0.26.0.rc1` is `0.26.0-rc.1`).
  The Release workflow publishes it only when an `NPM_TOKEN` secret is set; nothing is published
  yet. The hosts are exports: `@lostcoords/ui/hosts/turbo` (the same entry as `.`) and
  `@lostcoords/ui/hosts/htmx`.
- The htmx host (LCUI-67): `@lostcoords/ui/hosts/htmx` (`js/htmx.js`; import `htmx.org` 4 first, which the
  kit takes from the page) runs the kit on htmx and Stimulus in a page a bundler builds, with no Turbo and no
  importmap. `lc:leave` comes from `htmx:before:swap` when the main target is `document.body` and from
  `htmx:before:history:restore`, `lc:arrive` from `htmx:after:swap` (`load` for the page, `morph`, `frame`
  for an element, `stream` for an `hx-swap-oob`), `host.keep` and a watched element's own morph through an
  extension called `lc` (an app that sets `htmx.config.extensions` lists it), and `host.visit` through
  `htmx.ajax`. The request features: `data-lc-pending` from `htmx:before:request` to
  `htmx:finally:request`; the request toast of `lc_toast_region(requests: true)` for an answer of 400 or
  over that htmx did not swap (`hx-status:5xx="swap:none"`, `htmx.config.noSwap`) and for the network or
  a timeout, with `lc-request:failed` first (Retry and idempotency stay Turbo's); `hx-confirm` asks in
  `lc_confirm_dialog`; a form with a file is sent by the kit's XMLHttpRequest sender, so its progress
  shows. `lc:toast` and the new `lc:announce` (`{ message, politeness }`) arrive from `HX-Trigger` as they do
  from a script. The kit loads each controller and helper as a chunk of its own the first time its
  selector is on the page, so the build needs code splitting; `helpers/hosts/controllers.js` lists them
  and `bin/host-loaders` writes it (`test/host_loaders_test.rb` fails while it is out of date). `index.js`
  is the Turbo entry again, over `helpers/core`, which both hosts start. `bin/browser-test --project=htmx`
  runs the specs of `test/browser/htmx` (Chromium) on `bin/htmx-site`'s pages, built from the cases with
  htmx and the entry bundled with splitting, against a small fixture server for the swaps: the widget
  specs, the work and page budgets with the docs site's limits, and the signals and request features.
  `spec/cases` gain `toast`, `toast_region` and the confirm dialog. `js.hosts.htmx` in
  `test/size_budget.yml` holds the entry with Stimulus (155 KB, 40 KB gzip).
- `spec/components/<component>.yml` is the source of a component's options, values, defaults,
  elements, parts, names, keyboard and ARIA rows, for Ruby and Bun to read; `Component` loads a
  component from its file when there is one (`lc_badge` and `lc_button` first) and from its helper's
  DSL otherwise, and `api.json`, `contract.json` and `llms.txt` come out the same either way.
  `bin/spec --dump <component>` writes a file from the DSL once (LCUI-57). `bin/rails g
  lostcoords_ui:eject` copies the file beside the helper, where the app's copy is the one read.
- `LcController` (`lostcoords/ui/helpers/controller`), the base the kit's controllers move to: options
  from plain attributes (`static attrs`, with defaults, named `data-<identifier>-<name>` with no
  `-value`), listeners bound in code and delegated to `data-slot` parts (`static on`), `part` and
  `parts` that stay inside a nested controller of the same kind, `listen`, `keepAttributes`,
  `setup`, `teardown` and `pageLeaving`. No kit controller uses it yet (LCUI-55).
- `lostcoords/ui/helpers/host`: the host interface. `lc:leave` and `lc:arrive` on the document,
  each with `detail.target` (the document, or the frame or morphed element), `host.keep` and
  `host.visit`; the default host needs only `pagehide`, `pageshow` and `location.assign`, and
  `helpers/hosts/turbo` maps Turbo's events onto it. `keepThroughMorph` calls `host.keep`.
- Events are an API (LCUI-58): each of the 51 events the kit dispatches is declared with the
  `event` line of its component (its detail keys, whether it bubbles, whether it is
  cancelable), `Contract.to_h` publishes them as `event_details` beside the `events` names, and
  `test/unit/events.test.js` holds each to what the sources dispatch. `lc-search:connect` and
  `lc-emoji-picker:connect` are marked internal. Nothing that bubbled stops bubbling and no name
  changes. An app that writes its own component declares events with `event`, not `events:`
  (which now raises).
- Only an event the kit acts on is cancelable: `lc-sheet:before-close`, `lc-search:query`,
  `lc-menu:before-open`, `lc-popover:before-open`, `lc-hotkey:fire`, `lc-request:failed`,
  `lc-validate:start`, `lc-optimistic:reverted` and `lc-copy:before-share`. The others, which
  ignored `preventDefault()` already, no longer say they can be cancelled.
- `lc-request:failed` of a failed page visit now carries `retryAfter` and `attempts` (both null),
  as every other kind does.
- An Events guide: the events by component, `data-action="lc-combobox:change->filters#apply"` for
  Stimulus, `hx-trigger="lc-combobox:change"` on the form for htmx, and why a component's value
  travels in its field rather than in the detail (CSP).
- A host script at a kit module's logical path (`helpers/drag.js`, `index.js`) now stops the app at boot with the file it hides: since the move to `packages/ui/js` it would be served in the module's place. A host `controllers/lc_*.js` still replaces the kit's controller.
- The kit's sources moved: `app/assets/tailwind/lostcoords/ui` to `packages/ui/css`,
  `app/javascript/lostcoords/ui` to `packages/ui/js` and `vendor/heroicons` to `packages/ui/icons`
  (LCUI-78). An app's imports, importmap names and host-file overrides are unchanged;
  `engine.css` stays where tailwindcss-rails looks for it. The work-budget helpers still tell the
  kit's scripts from the app's by the kit's module names.
- `lc-toggle`, `lc-dock`, `lc-char-count`, `lc-date-format` and `lc-scroll-keeper` are on `LcController`
  (LCUI-62): their helpers write no `data-action`, `-target` or `-value`. The count and the date's
  text find their field and output by `data-slot` (`input` or `textarea`, `char-count-output`,
  `input-format-output`), the date's `type`, `style` and `locale` are `data-lc-date-format-type`,
  `-style` and `-locale`, the scroll keeper's key is `data-lc-scroll-keeper-key`, and both texts
  render again on `lc:arrive` after a morph. The scroll keeper saves its position on `lc:leave`.
  Each of the five modules weighs about 8 KB more (3 KB gzip) as it carries `controller.js` and
  `host.js`; the budget lines rose to match. `LcController` prepares its class at connect: Stimulus
  calls `afterLoad` after it has connected the elements already on the page, so a lazily loaded
  controller found its attrs and `on` map unset.
- `lc-tabs`, `lc-selection`, `lc-nav`, `lc-toc` and `lc-carousel` are on `LcController` (LCUI-62), with
  no `data-action`, `-target` or `-value` in `lc_tabs`, `lc_toggle_group`, `lc_nav_list`, `lc_toc`
  or `lc_carousel`; each part is found by its `data-slot`. lc-selection keeps its Stimulus value
  (`data-lc-selection-value-value`). lc-nav keeps its indicator carry across a render and its
  Firefox guard, now noted on `lc:leave` (a render with an incoming page, or a frame) and dropped on
  `lc:arrive`. lc-toc follows links added to its list with a `MutationObserver` instead of
  Stimulus's target callbacks. The carousel's counter is written again on `lc:arrive` after a
  morph, which replaces its `turbo:before-morph-element` action and the `keep` method. The five
  modules weigh 8 KB more each (3 KB gzip) for `controller.js` and `host.js`: their budget lines
  rose to match, and the carousel stress page's `htmlBytes` fell from 305,000 to 265,000.
- `lc:toast` on the document shows a toast from a script or a server's `HX-Trigger` header: `{ message, tone, timeout }`, text only (a markup message shows as text, and a `target` key is ignored), copied from the base toast for its tone that `lc_toast_region` now renders on every page (`data-lc-toast-bases`; the request lines come with `requests: true`). With no region it does nothing and warns in the console. `lc-toast` and `lc-toast-region` are on `LcController`: a toast's clicks and its undo's submit are heard by the controller, and the region drops a fading toast as a morph reaches it through `lc:leave`, with no `turbo:` listener left in them. New attributes `data-lc-toast-base`, `data-lc-toast-bases` and `data-lc-toast-reading`; `bin/spec` holds the two components' declarations (LCUI-61).

## 0.25.0

The apps' asks from their 0.24 upgrades (options, variables and behaviours for what wariwari,
sagyocafe and Shirabe kept their own allowances and controllers for, and the bugs those upgrades
found), and five larger pieces:
- Motion: a Motion guide, one set of `--lc-duration-*` and `--lc-ease-*` tokens that every kit
  transition uses, hover fills that are instant in, list motion through morphs, and
  `assert_lc_motion`.
- Error handling: a slow state and a timeout, expired sessions and foreign error pages that keep
  the form, Retry-After, reads that retry by themselves, a stream that resyncs, `SavesOnce`, and an
  Errors guide.
- Sizing: section spacing that grows with the screen, a 22px heading and a fluid display, 32px
  option rows, one surface radius, an 80px header and icon tokens.
- Glass and toasts: one glass material on every glass surface, inverted toasts, and a stacked deck.
- Sheets and reorder: sheets that follow the finger, and whole-row drag.

A breaking release: each renamed option raises with its replacement, and each removed name is
listed below.

### Upgrade

1. Update the gem and run the app's tests. A renamed option raises with what to use instead, and
   `assert_lc_contract` lists each removed class the app still writes.
2. Work through the list below. Each line is "find X → replace with Y".

- `lc_copy_button icon_only: :narrow` → `icon_only_until: :sm` (or `:md`, `:lg`); the class
  `lc-copy--narrow` → `lc-copy--icon-until-sm`.
- A test that counts headings around `lc_search`: group and history titles are a `<p>` in a
  `div role=group`, not an `<h2>` (sagyocafe's `dialog#map-search` heading skip can go).
- An `lc-request:failed` listener that switches on `detail.kind` → also expect `"page"` (a frame
  answered without the frame, now announced before its visit; `preventDefault()` keeps the visit),
  `"timeout"`, `"session"`, `"too_large"`, `"throttled"` and `"unavailable"`; a read that retries
  reports once, when it gives up, with `detail.attempts` (wariwari's `posthog.js` and shirabe's
  `review_controller.js` listen).
- sagyocafe's `map_transition.js` and its `data-map-transition` rules in `motion.css` →
  `data-lc-transition-live` on the map (with its id and `data-turbo-permanent`).
- Shirabe's `theme`, `poll` and `in_view` controllers → `lc_theme_switcher persist_url:`,
  `data-lc-poll` with `data-lc-poll-visit`, and `data-lc-in-view-motion`.
- `--lc-motion-quick` → `--lc-duration-hover-out` for a colour or fill that fades, `--lc-duration-enter-sm` for
  a thing that moves or opens; `--lc-motion-control` → `--lc-duration-enter-sm`; `--lc-motion-feedback` →
  `--lc-duration-feedback` (100 ms; it was 180); `--lc-ease-out` → `--lc-ease-standard`, or
  `--lc-ease-decelerate` for an enter and `--lc-ease-accelerate` for an exit; `--lc-sheet-duration` →
  `--lc-duration-sheet`; `--lc-sheet-exit-duration` → `--lc-duration-sheet-exit`. The old names are
  gone, so a `var()` of one is invalid and its transition does not run (sagyocafe: `places/_header.html.erb:47`,
  `:50`, `:74` for `--lc-sheet-duration`, `tokens.css:166`, `places/_sections.html.erb:7`,
  `places/_save_menu.html.erb:11`, `layouts/map.html.erb:99` and `ui/map_helper.rb:107`, `:141` for `-quick`,
  `layouts/map.html.erb:145` for `-control`, `tokens.css:16` for `--lc-ease-out`; wariwari: `tokens.css`
  and `app/*.css` 15 lines of `--lc-ease-out`, `ui/balance_helper.rb:5` for `-quick`,
  `ui/amount_helper.rb:30` for `-control`; shirabe none).
- A hover or press fill your own CSS fades in (`transition: background-color …` with a `:hover` that
  sets one) → add `transition-duration: 0s` to the `:hover` and `:active` rule (`hover:duration-0`);
  `assert_lc_motion` lists each. A selector written for `transition-duration` on a kit component
  (`.lc-button`, `.lc-menu-item`, `.lc-nav-list` link) → the component's own timing is now the
  tokens above, set them rather than the property.
- Your own animation or transition that relied on the kit's reduced-motion reset (every
  `animation-duration` forced to `1ms` and every `transition-duration` to `0s` under
  `prefers-reduced-motion: reduce`) → put its movement in `motion-safe:` or
  `@media (prefers-reduced-motion: no-preference)`; the reset is gone and `assert_lc_motion` reports
  a keyframe that moves outside it.
- A test or stylesheet that reads a kit component's `transition-duration` or `transition-property`
  (sagyocafe, wariwari and shirabe: none found).
- `form.avatar_upload` with `class:`, `data:` or `aria:` meant for the file input → put them in
  `input_attributes:` (they now land on the upload's root; `direct_upload: true` still reaches the
  input). sagyocafe's wrapper div in `accounts/_avatar_field` can go, and so can its
  `form.multipart = true`.
- Avatar initials changed: "haruka" was H and is now HA, "Haruka Yamada" is HA (the first two
  letters, not one per word), 田中 is 田, and no name is `?`. An app with its own rule listens to
  `lc-avatar-upload:initials`: sagyocafe's `avatar_initials_controller.js` can go.
- A test that expects `initials` text inside an avatar with a photo: the initials stay in the markup
  under the photo, which once loaded paints on `--background`; drop the workaround that left them out
  (sagyocafe's `profile_avatar`).
- A stylesheet or test that reads `[data-slot=file-drop-files]` as a `<span>` of comma-joined names
  → it is a `<ul>` with one `[data-slot=file-drop-file]` row per file. A multiple zone now
  collects files across picks instead of replacing them.
- The `Idempotency-Key` header is the draft's quoted string (`"8e03…"`), not a bare UUID: server code
  that reads it raw (wariwari's `IdempotentWrites` compares the header as is) → unquote it, or use
  `Lostcoords::Ui::SavesOnce`, which accepts both. wariwari's own `saves_once.rb` and
  `helpers/idempotency.js` → the kit's `SavesOnce` (with `lc_idempotency_scope` set to the group)
  and `idempotencyKeyFor`; its API's `idempotent_writes.rb` stays.
- sagyocafe's `render_rate_limited` for pages → `rate_limit … with: -> { lc_rate_limited
  "errors/too_many_requests", layout: "editorial" }`; add `include Lostcoords::Ui::RequestFailures`
  to `ApplicationController` in each app (an expired session then offers Reload, not a lost form).
- wariwari's `list_motion_controller.js` → `data-lc-list-motion="li:has(> h3), h3 + ul > li"` on the
  list, `data-motion` → `data-lc-motion` and `data-roll` → `data-lc-roll` in
  `groups/_transaction_day.html.erb`, and the keyframes and `[data-motion]`, `[data-leaving]` and
  `[data-rolling]` rules in `transactions.css` deleted (keep the icon pop, set `--lc-motion-gap:
  -1rem` on the day rows); `held_toast_controller.js` and `shared/_held_toast.html.erb` →
  `lc_toast …, after_refresh: true`; the group tabs' `transition_name` workaround →
  `lc_nav_list id: "group-tabs"`.

- `data: { thing_target: …, action: … }` on `lc_select`, `lc_checkbox`, `lc_radio`, `lc_switch`,
  `lc_combobox`, `lc_tag_input` or an `lc_input` with `icon:`, `leading:`, `trailing:` or `format:`
  → `input_attributes: { data: { … } }`, which reaches the control; `assert_lc_views` fails on the
  `wrapped_data` rule (shirabe: 8 call sites, in `study/cards`, `study/decks`, `study/imports`,
  `settings` and `account/settings`; sagyocafe and wariwari none).
- JS that reads the phone breakpoint or `prefers-reduced-motion` itself, a `:root` variable set to
  the kit's own value, and `getControllerForElementAndIdentifier(…, "lc-menu")` → the
  `lostcoords/ui/helpers/viewport` exports, delete the variable, `panelFor`; `assert_lc_views` fails
  on the new `own_viewport` and `restated_token` rules and on `hand_wired` for the lookup (shirabe:
  `search_jump_controller.js:42`, four tokens in `palette.css`, and three restated in its `@theme`
  block at `application.css:244`, `:284` and `:290`). Delete the house rules that held
  them (wariwari's `viewport`, `gem_token_restatement`, `panel_controller`).
- An `allow:` key that is not `"path:rule"`, `"path:rule:token"`, `"path:line:rule"` or a Regexp
  → raises, naming the forms; prefer `path:rule:token`, which an edit above the finding keeps.
- A step's `hint:` in `lc_form_steps` now renders before its fields (sagyocafe's
  `place_submissions/_form.html.erb:6-7` writes each hint as the step's first line: use `hint:`
  and delete them); a step is `data-current` and, with scripting, hidden until the controller
  shows it, so the `hidden` steps written by hand can go.
- A hand-written `<input class="lc-switch" role="switch">` in a row that is the label →
  `lc_switch nil, bare: true, name: …`.
- Your own `.lc-input` font size or border rule → `--lc-field-font-size` and `--lc-field-edge`.

- `lc_dialog side: :start` or `:end` (the 0.24 spelling of a drawer, already raising) → `edge:`.
  `side:` now places a context or anchored dialog (below). No app writes it: none found in
  sagyocafe, wariwari or shirabe.
- A sheet that opened in 500 ms (`--lc-sheet-duration`) now opens in 420 ms
  (`--lc-duration-sheet`), and closes in 300 ms (`--lc-duration-sheet-exit`); a sheet your app
  times by hand follows once renamed (above). Set `--lc-duration-sheet: 500ms` to keep the old time.
- New checks to add: `bin/rails g lostcoords_ui:agents` for rule 11 (the block in `AGENTS.md` names the
  kit's version and `assert_lc_agents` fails an old one: run it again at every release; sagyocafe and
  wariwari's tests fail until it has), and `assert_lc_motion(root:
  Rails.root)` from `lostcoords/ui/test/motion_assertions`, whose findings each name their fix and
  their `allow:` key (`"kind:selector"`, with a reason). At 0.24.0 sagyocafe has 0, wariwari 21
  (7 literal durations, 11 over 400 ms, 3 moving keyframes) and shirabe 24 (4 hover fade-ins, 8
  literal durations, 4 over 400 ms, 2 moving keyframes, 6 forced `1ms` resets). `assert_lc_views`
  also fails a `data-motion` row with no `id` (`morph_without_id`; none in the three apps).
- `--lc-glass-hud-fill`, `--lc-glass-hud-ink`, `--lc-glass-hud-shadow`, `--lc-glass-hud-solid` and
  `lc_glass variant: :hud` (class `lc-glass--hud`) → delete them: a toast is plain glass now, the
  one material of every glass surface. Restyle a toast through `--lc-glass-fill` as any glass, or
  `--lc-toast-radius`, `--lc-toast-shadow` and `--lc-toast-ink`. shirabe `application.css:195-199`
  sets the first, third and fourth; the toast's own look is `lc_toast_region variant:` now.
- The class `lc-glass--thick` → delete it where the app writes it (the kit's dock, docked nav and
  app header no longer emit it): glass has one fill, 80% of the page (84% in dark), where the dock
  and header's phone fill was 90%. A host that wants a denser bar sets `--lc-glass-fill`. No hits
  in sagyocafe, wariwari or shirabe.
- Sizing (B17), all of it from the audit: the UIs breathe more and are denser where a mouse is.
  Each default below moves; the line says how to keep the old value.
  - `--spacing-section` (`gap: :section`, `gap-section`) is 32px on a phone growing to 48px by a
    1040px screen: keep 32px with `@theme { --spacing-section: 2rem; }`. sagyocafe 32 hits,
    wariwari 5, shirabe 0. The new `--spacing-group` (24px, `gap: :group`) sits between content and
    section and `--spacing-region` (64px to 96px, `gap: :region`) is for a marketing region: the docs
    landing uses it, so an app's landing may too.
  - The heading role is 22/28 (was 20/28) so it parts from the subheading: keep it with
    `@theme { --text-heading: 1.25rem; }`. sagyocafe 16 uses of `size: :heading`, wariwari 1,
    shirabe 9. The display role is fluid, 36/40px on a phone to 48/52px on a desktop (was 36/40
    everywhere): keep it with `--text-display: 2.25rem; --text-display--line-height: 2.5rem;`.
    sagyocafe 3 uses, shirabe 1.
  - Japanese heading line heights follow the size: display 1.2, title 1.3, heading and subheading
    1.4 (all were 1.4), and `lc_prose` h1 and h2 1.3. Keep one value with
    `--text-title--line-height: 1.4` (and the others) under `[lang]:lang(ja)`, or
    `--lc-reading-heading-leading` in a prose. sagyocafe and wariwari render Japanese.
  - `lc_text size: :label` and the label role are weight 500 (`lc-text--label` forced 600): add
    `font-semibold` where 600 was meant. A field's label and the list group's labels stay 600.
    sagyocafe 6 uses, wariwari 23, shirabe 33.
  - Menu items, combobox options and a plain list field's row are 32px on a mouse (menu items were
    40px, a field row 36px) and 44px on touch, as picker options already were. There is no
    variable (one density): an app that wants 40px writes `min-block-size: var(--spacing-control-md)`
    on `.lc-menu-item` and `.lc-combobox-option`. sagyocafe 16 menus, selects and pickers, wariwari
    111, shirabe 64; a test that measures an item's height changes.
  - Corners: `lc-list-group` is 24px like a card (it was 32px), a menu item and a combobox option
    are 16px, concentric in their 24px panel and its 8px padding (they were 21px), and a picker
    option is 21px in the 32px panel (it was 16px). Keep a 32px group with
    `.lc-list-group { border-radius: --theme(--radius-3xl inline); }`. sagyocafe 28 list groups,
    wariwari 15, shirabe 16.
  - Icons are on the new `--spacing-icon` (16px) and `--spacing-icon-lg` (20px) tokens: a button's
    icon is 16px (20px on a large button) in place of `1.1em` (15 to 18px), an icon button's 20px
    (16px small), and rows, menu items, nav links, field adornments and list icons 20px or 16px
    where they were 18px. An app that sized an icon in a button, row or menu itself can use the
    tokens (`size-icon`, `size-icon-lg`).
  - The app header's bar is 56px (was 64px) with 12px below it (was 16px), so the header is 80px, the
    `--lc-sticky-offset` it has always reported: keep the old box with `--lc-app-header-padding-block-end:
    1rem` and a `min-block-size: 4rem` on the bar (shirabe `application.css:2153` already restyles it).
    shirabe `home/index.html.erb:23` → delete `-0.75rem` from the hero's `min-h`, since the header
    is its sticky offset now. wariwari's `md:pt-4` on both headers makes them 84px: drop it for 80px.
- `text-foreground` on an `lc_glass` in the top layer (a popover or dock) → delete the class, as the
  glass sets its own ink there, and delete its `allow:` entry in `assert_lc_views`: the check fails an
  allowance no finding needs (`stale_allow`). wariwari: `groups/_transaction_batch`,
  `groups/_view_only_banner` and `pricing/_bulk_edit_demo`, and the matching line in
  `test/lib/ui_views_test.rb`.

### Changes


- Sheets follow the finger (LCUI-76): `lc_sheet` and `lc_snap_sheet` start a drag after 6px and
  keep their edge on the finger from the press, where Chromium's held-back first touchmoves made
  the sheet start about 20px late and stay 20px behind. A touch the sheet owns (below the top
  detent or rest, and off any scroller) is followed by pointer events under `touch-action: none`;
  the release speed is the finger's over its last 100ms; a drag moves the sheet by its transform
  alone (a `lc_sheet` with detents is laid out at its largest and slid, then laid out at its
  detent again at rest), and a sheet pulled past its top rubber-bands from where it is, comes
  back on release and no longer steps down as the next drag begins. A release faster than 0.4px a
  millisecond moves at least one detent or rest the way it was flung. The handle of `lc_snap_sheet`
  answers the arrow keys, Home and End, has `aria-expanded` (false at the lowest rest) and
  announces the rest the visitor chose ("Sheet at half height", in en, es and ja). The sheet is
  not modal: the page behind it stays interactive at every rest.
- Docs: the Blocks pages are gone (no kit name changes; the dock and app header specs keep their pages as
  fixtures), and the landing page gains bentos built from the kit's helpers: form steps, stats, search,
  avatar upload, carousel, toast with undo and rating, reorder, search and a section row. The docs header is the
  floating pill (`variant: :bar`), as wariwari's.
- `lc_heading tone:` (with `lc_text`'s tones) and `size_from: { sm: :title }`, a size from a
  breakpoint up.
- `lc_link size: :small`.
- `lc_text tone: :on_primary` for text on the primary fill, and `--lc-text-ink` for an app's own
  ink; a `<strong>` in muted text keeps the full ink.
- `lc_prose size: :large` and `tone: :default`; `--lc-reading-h1-size`, `--lc-reading-h2-size`,
  `--lc-reading-h3-size` and `--lc-reading-marker`.
- `data-lc-anchor-target` gives a plain section the heading anchor's scroll margin.
- `lc_copy_button icon_only_until:` takes the breakpoint form.
- `lc_search`: `data-lc-search-open="<id>"` opens a search from any element; group and history
  titles add no headings; the shortcut during the fade opens it again.
- `settleSheet(element, rest, { from })` in `helpers/snap_sheet`.
- `lc_nav_list size: :sm` and `equal:`.
- `lc_carousel` in a dialog takes the arrow keys from anywhere in it and announces its position on
  open, and `data-lc-carousel-show` reads the slide out wherever the carousel is; `previous_label:`,
  `next_label:` and `position_label:`.
- An `lc_avatar` photo paints on `--background` once it has loaded, with no initials or `color:`
  showing through a transparent one, in the crop preview too; while it loads the initials and the
  colour show, and if it fails they stay (`data-lc-avatar-loaded` and `data-lc-avatar-failed`, set
  by one listener on the document). A transparent crop encodes PNG where WebP isn't available
  (JPEG stays for opaque crops).
- Avatar initials are two Latin letters, or one grapheme for kanji, kana, other scripts and
  symbols, and `?` for no name, the same in Ruby and in `initials_from:`.
- `form.avatar_upload` makes the form multipart; `class:` and attributes land on its root and
  `input_attributes:` on the file input.
- `lc_file_drop` and `form.file_field`: `max_bytes:`, `max_total:` and `max_edge:` (shrinks an
  image in the browser, dropping its EXIF; undecodable files go as they are); `lc_file_drop` adds a
  removable list of the files, `preview:` thumbnails and an error line, and fires
  `lc-file-drop:change`.
- A Turbo form that sends a file reports upload progress (`data-lc-uploading`,
  drawn as a bar and announced at the start, each quarter and the end), and Turbo handles the
  answer as usual, with its own request headers.
- `lc_tabs tab_param:` keeps the open tab in a query parameter.
- Confirm: a question asked again before the last close event fired no longer answers Cancel
  (Chromium); wariwari can drop `keep_editing`'s wait.
- `data-turbo-confirm-phrase` asks for a text to be typed before a destructive confirm's accept
  button works.
- `data-lc-dialog-close="render"` on an element a Turbo Stream or frame brings into a dialog closes
  it (replaces shirabe's `dialog-dismiss` controller).
- `lc_popover hover: true`, a hint that opens on hover as well as on tap and key (replaces
  shirabe's `hint` controller).
- `lc_dialog side:` and `align:` place a context or anchored dialog as `lc_popover` places its
  panel (below its trigger, flipped where there is no room); `title_align: :center`;
  `--lc-dialog-body-padding`, `--lc-dialog-title-font` and `--lc-dialog-title-size`.
- Toasts in an open dialog sit at its top edge, clear of its footer.
- `--lc-sheet-padding-block-end`; a phone sheet header holding `sheet.close` leaves room for it and
  centres its title.
- A hotkey that focuses a field during a dialog's exit (Safari, Firefox) focuses it once the
  dialog has closed.
- `lc_toc orientation: :horizontal`, a row of section tabs; `root:` accepts a clipping box (a snap
  sheet's body); no focus ring after a tap; `toc.link` takes a block.
- `lc_theme_switcher persist_url:` sends each pick as a PATCH of `theme=<choice>`; `data-lc-theme-color-source`
  on a hero makes the theme-color follow its background.
- `data-lc-poll` aborts a reload in flight when its marker leaves the page; `data-lc-poll-visit` visits
  any answer without the frame.
- `data-lc-in-view-motion` leaves an element unwatched under reduced motion, the device's or `html[data-motion]`.
- `lc-request:failed` with `kind: "page"` before a frame-missing visit; `showRevertedToast()` is published
  from `helpers/requests`.
- `data-lc-transition-live` keeps a permanent element (a map) live and clickable through a view transition.
- Lazy frames still waiting are skipped by the browser while off screen (`content-visibility`): 75% less
  restyling on 60 frames.
- Chrome on iOS is judged by its iOS version against Safari's floor in `allow_browser`.
- Glass is one material: every glass surface (nav pills, the app header, the dock, menus, popovers,
  pickers, the search bar and panel, glass buttons, toasts) has the same fill, edge, rim and blur in
  each theme (80% of the page, 84% in dark); a variant sets only its shape and elevation. The
  search panel's own 82% fill, the thick phone fill and the toast's sheen gradient are gone.
- `lc_toast_region variant: :inverted`: smoked glass in the polarity of a tooltip, dark over a light
  page and a raised light step of the palette over a dark one, for every toast the region shows
  (request toasts too); `--lc-toast-fill`, `-solid`, `-ink`, `-close-ink`, `-action-fill`,
  `-success`, `-warning`, `-destructive`, `-primary`, `-edge`, `-rim`, `-radius` and `-shadow`.
- `lc_toast_region stack: true`: older toasts collapse behind the newest (12px and 5% a step, the
  third hidden) and fan out on hover, focus within and a tap; their clocks wait while open, and
  toasts no longer replace each other there.
- The Requests guide says Save once compares form fields; a `lc-copy:before-share` download example.
- `assert_lc_views` flags a Stimulus target or action in the `data:` of a form control whose
  `data:` lands on its wrapper (`wrapped_data`), naming `input_attributes:`; the helpers log the
  same mistake once per message outside production.
- `assert_lc_views` takes over wariwari's house rules: `own_viewport`, `restated_token` and the
  `getControllerForElementAndIdentifier` lookup of a removed controller; `allow:` takes
  `"path:rule:token"`.
- The IntersectionObserver warning names `data-lc-in-view-watch` and `lc_reveal`.
- Work budgets take `animating:`, a selector for a Lottie, canvas or `requestAnimationFrame`
  loop, in `assertPageWork`, `assertWork`, `assert_lc_page_work` and `assert_lc_work`.
- `bin/rails g lostcoords_ui:eject lc_badge` copies a component's helper file, stylesheets and
  controllers into the app, and the kit loads them in place of its own.
- `lc_toggle_group scroll: :narrow` masks only while it scrolls, so a wrapped pill's focus ring is
  whole; `selection: :app` leaves the choice to the app's controller; `--lc-toggle-group-inset` runs
  a scrolling pills row to the page's edge.
- `elevated:` on `lc_button`, `lc_button_link_to`, `lc_button_to` and the icon buttons: a shadow, and
  the page's fill for ghost and outline, over a map or a photo.
- `lc_button layout: :stacked` and `:adaptive` (icon over a small label); `--lc-button-radius` and
  `--lc-button-padding`.
- `lc_card variant: :interactive` (hover fill, shadow and lift, also on `data-hovered`);
  `--lc-card-radius` and `--lc-card-padding-end`.
- `lc_skeleton shape:` (`round`, `circle`) and `height:`; `lc_empty_state padding:`;
  `lc_select_trigger text: :subheading`.
- `lc_app_header`: `--lc-app-header-padding-block-start`, `-end`, `--lc-app-header-bar-width` and
  `--lc-app-header-bar-inset-start`, `-end`; no backdrop blur while its glass is clear.
- `lc_glass` takes `--foreground` ink in the top layer; spinners and a pending button's spinner keep
  turning under `html[data-motion="reduced"|"none"]`.
- A file a form sent counts as saved: `warn_unsaved:` no longer asks before the save's own
  redirect.
- `lc_form_steps`: `skip_if:` on an `lc_fieldset` or `data-lc-skip-if` on any element in a step;
  `label:` for the stepper apart from the legend; `ready_if:` holds Next until a selector matches;
  the shown step is `data-current` from the server.
- `lc_reorder variant: :plain`, `form_attributes:` and `draggable: false` on an item.
- `lc_input` and `lc_textarea` `char_count:` and `focus_on_load:` (not on a phone); the form
  builder's fields take both.
- `--lc-field-font-size` and `--lc-field-edge` for text fields; defaults unchanged.
- `lc_switch nil, bare: true`, the switch input alone for a row that is the label.
- The Motion guide (`/motion`, `doc/guides/motion.md`): rules for hover and press, durations,
  easing, interruption, performance and reduced motion, each with its reason and its source.
- One set of motion tokens: `--lc-duration-instant`, `-feedback`, `-hover-out`, `-enter-sm`,
  `-exit-sm`, `-row`, `-modal-in`, `-modal-out`, `-sheet`, `-sheet-exit` and `-highlight`, and
  `--lc-ease-decelerate`, `-accelerate`, `-standard` and `-spring-subtle` beside `--lc-ease-out-expo`
  and `--lc-ease-sheet`. `html[data-motion="none"]` sets every duration to `0s`.
- Every transition and animation in the kit is on those tokens: no literal duration, nothing over
  400 ms but sheets and the highlight. Hover and press fills are instant in and fade out over
  `--lc-duration-hover-out`; enters decelerate and exits accelerate over a shorter time (dialogs and
  pickers `-modal-in` and `-modal-out`, panels, tooltips and toasts `-enter-sm` and `-exit-sm`, a
  collapsible's height `-row`). `--lc-panel-duration`, `--lc-panel-ease` and `--lc-panel-exit-duration`
  default to the new tokens, and `--lc-reveal-duration` to `--lc-duration-row` (280 ms, not 600).
- Tabs, toggle groups, toggle chips, nav list and table-of-contents links, menu items, picker
  options and emoji buttons switch at once, so the one just left is never lit beside the one chosen
  (wariwari's group tabs kept a 150 ms fade). The sliding indicators and thumb still move.
- Reduced motion is handled by each component, not a reset on every element: movement (translate,
  scale, rotate, height, blur) is dropped, and what still fades takes `--lc-duration-feedback`
  (`html[data-motion="reduced"]` and the device setting set the other durations to it). A spinner
  keeps turning. The `animation-duration: 1ms !important` rule in the base layer is gone.
- `assert_lc_motion` and `bin/rails lostcoords_ui:check_motion` (`config.lostcoords_ui.motion_allow`):
  a duration over 400 ms, a duration written as a number, a hover fill that fades in, `linear` or
  `ease-in` on the wrong motion, a keyframe that moves outside `no-preference`, a forced `1ms`
  reset and an animated `max-height`.
- `assert_lc_views` finds a row marked `data-motion` with no `id` (`morph_without_id`).
- The AGENTS block and the README have rule 11, "Keep motion to the guide", and the check.
- `lc_toast after_refresh: true` holds the toast in a template until the page refresh the same
  response asks for renders (or 2 seconds), so it lands with the change it names, and keeps it
  through the morph.
- `lc_list_motion` (`data-lc-list-motion` on any list): rows a Turbo morph adds, saves and drops
  have their own motion. The server marks a row `data-lc-motion="added"` (opens to its measured
  height, content rises) or `"saved"` (lit); a row the refresh drops is held, lets go and closes,
  and one that comes back mid-close (Undo) stays; `data-lc-roll` on a figure rolls it to its new
  value, up when it grew, down when it shrank (`data-lc-roll="always"` for a count); Turbo's cache
  holds no mark. `--lc-motion-lit` and `--lc-motion-gap`. Reduced motion keeps only the light.
- `lc_nav_list id:` keeps its indicator through a render that replaces the list (tabs inside the
  frame they swap, a layout's nav on a visit): the new list's indicator starts where the last one
  stood and slides to the new link, while the content swaps at once. A list outside the frame
  already slid; reduced motion has no slide.
- Request failures, once the layout renders `lc_toast_region(requests: true)`: a request still pending
  after 10 s carries `data-lc-slow` (the `lc-slow:` variant), and after 40 s (above kamal-proxy's 30 s)
  the kit cancels it and reports `kind: "timeout"` with Retry under the same `Idempotency-Key`;
  `data-lc-timeout="90s"` on a form, link or frame sets that limit and `"none"` removes it, and a form
  that sends a file has none by default. An error answer that isn't the app's own page (no toast
  region: `public/422.html`, a proxy's 413 or 408, an empty 401 or 403) leaves the form or frame as it
  was and is reported: `kind: "session"` (a 401, a 403, an expired CSRF token) with a Reload action
  that says whether what was typed comes back (`draft:`), `"too_large"` for a 413, `"server"` for the
  rest. A 429 or 503 with `Retry-After` is `"throttled"` or `"unavailable"`: the toast says how long to
  wait and shows Retry once that has passed, and polled frames wait at least that long. `lc-request:failed`
  carries `retryAfter` (seconds). A 409 with `Lc-Failure: processing` is sent once more by itself, after
  its `Retry-After` or 1 s, under the same key: the only write the kit retries. `idempotencyKeyFor(scope,
  body)` and `idempotencyKeyDone(scope)` give an app's own fetch the form's key logic.
- `Lostcoords::Ui::RequestFailures` (include it in ApplicationController): an expired CSRF token answers
  a Turbo request with an empty 422 and `Lc-Failure: session`, so the page keeps the form.
  `lc_rate_limited` (for `rate_limit with:`) sets `Retry-After` from the limit's window, answers a frame or
  stream with a bare 429 and a visit with the page you name or `public/429.html`.
- `Lostcoords::Ui::SavesOnce` (`saves_once only: :create`, with `bin/rails g lostcoords_ui:saves_once` for the
  receipts table): a write sent twice under one `Idempotency-Key` is saved once and answered the second time
  with the first answer and `Idempotent-Replayed: true`; a key still running gets a 409, the same key with
  another request a 422, and receipts expire after 24 hours.
- Polling's backoff takes full jitter between the interval and the longest wait, and reads `Retry-After`.
- Lazy frames, infinite scroll pages and `lc_search`'s remote results try twice more (lazy frames, pages) or once
  more (search) by themselves when there was no answer, a 5xx or a timeout, after a wait drawn at random (full
  jitter, up to 1 s then 2 s), before they show their failure; a 4xx doesn't retry, and a frame or page that failed
  loads again when the browser comes back online. Such a read dispatches `lc-request:failed` once, when it gives up, with `attempts` in its detail (3 for a lazy frame or page, 2 for search), and nothing when a retry works. Writes never retry by themselves.
- `<html data-lc-stream-disconnected>` while a Turbo Stream source that was connected has been disconnected for
  more than 3 s, and one `Turbo.session.refresh()` when every source is connected again (a morphing page keeps its
  scroll and focus; a dialog or a focused field holds it until they end).
- `lc_search`'s failed fetch reports through `lc-request:failed` (kind `network` or `server`) while keeping its inline
  note and no toast. The avatar upload has no fetch of its own (the form's upload is Turbo's, and reports as any form
  does), and live validation and the background prefetches stay silent.
- `lc_search`'s opening and closing animation read `--lc-duration-sheet`, `--lc-duration-exit-sm` and the ease tokens,
  so `html[data-motion="none"]` and an app's retuned tokens reach them (the close fade was 160 ms, now 120 ms).
- A new Errors guide (`/errors`, `doc/guides/errors.md`, in llms.txt and search): what to answer by status, timeouts, expired
  sessions, `lc_rate_limited`, offline and Retry, save once, streams, error pages, telemetry (forwarding `lc-request:failed`),
  what the kit doesn't do and a comparison with SWR, TanStack Query and htmx, each rule with its source. The Requests guide's
  failure, offline, Retry and save-once sections moved there (`/requests#failures`, `#offline`, `#retry` and `#idempotency` are
  now `/errors#failures`, `#retry` and `#idempotency`). The AGENTS block gains a line: a write never retries by itself.
- An ejected helper's own options are what `assert_lc_views` and the reference read
  (`Component.for` answers with the copy), and a server that reloads code loads an edited copy on
  the next request, and a copy ejected while it runs, with no restart.
- `char_count:` renders its count on the server where the value is known (the builder's from the
  record), so no empty counter shows before the script runs.
- `lc_reorder` `draggable: false` renders the item `data-fixed` with its handle hidden, in place of
  no handle at all: a script that removes `data-fixed` lets the item move (a language switched
  on) and one that sets it stops it, and the Tab stop follows.
- `lc_reorder drag: :row` makes the whole row the thing to drag, beside its handle (which stays for
  the keyboard and screen readers). A mouse or pen drags after moving a few pixels; a finger drags
  after a long press (400 ms, with a small lift), so the page still scrolls under it; a link or button
  in the row still works as itself, and a press in a field is the field's own.
- A lifted `lc_reorder` row takes a full radius of its own, animating to it, in place of keeping the
  group's square top or bottom corners; the row that ends up first or last takes the group's.
- `lc_reorder` moves a row to the first or last place by dragging: the row held against the list's
  end now counts as having reached the end row's centre, where it had to pass it and never could.
- `assert_lc_views` checks the form builder's controls (`f.select`, `f.choice`, `f.text_field` with
  `icon:` and the like, `form.field as:`) for a Stimulus target or action in `data:` that lands on
  the wrapper (`wrapped_data`), and an `@theme` block for a variable restated at the kit's value
  (`restated_token`). A field's, tabindex's or image's finding takes its field name, value or `src`
  as its token, so `"path:rule:token"` allows one apart from its neighbours.
- `lc_theme_switcher persist_url:` has a live example (a stand-in server prints the PATCH it got);
  the theme specs find their switchers by the example's title, not by their place on the page.
- `focus_on_load:` has a live example, a field loaded into a frame on demand, which takes focus as
  it arrives and leaves the docs page's own focus alone.
- Sizing: `lc_stack` and `lc_inline` take `gap: :group` (24px) and `gap: :region` (64px to 96px) beside
  the section step, which grows from 32px to 48px; icons, the heading and display roles, the
  header bar, option rows and the radii in the Upgrade checklist are one scale: `--spacing-icon`,
  `--spacing-icon-lg`, a 22/28 heading, a fluid display, a 56px header bar, 32px menu, option and
  field rows on a mouse (44px on touch), one 24px surface radius and concentric menu items, line
  heights for Japanese headings by size, and one label weight. The docs article's prose runs at the
  reading measure and the landing uses the page step.

## 0.24.0

A breaking release. The options use one vocabulary, every option is strict, dialogs open one way and
menus run one way, and an app can check its views and pages against the kit's rules. Renamed and
removed options have no deprecation period. Each one raises an error that names its replacement.

### Upgrade

1. Update the gem and run the app's tests. A renamed, removed or unknown option raises with what to
   use instead, `config.lostcoords_ui.delegated_panels` stops the boot, and `assert_lc_contract`
   lists each removed class, attribute, controller and event that the app still writes.
2. Work through each list below. Each line is "find X → replace with Y". The app hits in brackets
   are from sagyocafe, wariwari and shirabe at 0.23.0.

#### Setup and checks

- `config.lostcoords_ui.delegated_panels` → delete it. Menus and popovers always run from the
  document.
- An app's own `app/javascript/controllers/lc_dialog_controller.js` → delete it. Nothing loads it.
- `--_lc-*` in the app's CSS → a published `--lc-*` variable. `assert_lc_contract` now fails on
  private variables (sagyocafe `map.css:213`, `:233`; shirabe `application.css:2320`, `:2323`).
- `--lc-shadow-md`, which the kit never published → `--lc-shadow-sm`, `--lc-shadow` or
  `--lc-shadow-lg` (sagyocafe `place_submissions/_form.html.erb:33`).
- Hand-written kit rules in `bin/house-rules` → `assert_lc_views(root: Rails.root)` from
  `lostcoords/ui/test/view_assertions`, beside `assert_lc_contract`. Delete the checks it covers
  (wariwari `gem_component_class`, `view_class_builder`, `hand_wired_sheet`, `gem_class_selector`,
  `hand_registered_dialog`, `viewport`, `gem_token_restatement`).
- Kit rules written by hand in `AGENTS.md` → run `bin/rails g lostcoords_ui:agents`, delete the
  hand-written rules its block replaces, and add `assert_lc_agents(root: Rails.root)` from
  `lostcoords/ui/test/agents_assertions` (sagyocafe `AGENTS.md:117-119`, wariwari `:60-61`,
  shirabe `:99-103`, which says to write the kit's classes).
- Code that reads `api.json`'s `parts[]` as strings → read `parts[].signature`. Each part is now an
  object.
- Code that matches the kit's error texts → match the new texts, such as
  `Invalid size: :xl for lc_button`.

#### Any helper

- A keyword that no option takes and that isn't an attribute of the element now raises
  `lc_x has no y: option; did you mean …` → use the option it names, `aria: {}`, `data: {}` or a
  hyphenated attribute name.
- `lc_button as: :span` → delete it. It never rendered a span (wariwari 3, shirabe 1).
- `lc_button pressed: true` → `aria: { pressed: true }`, or `lc_toggle pressed:`.
- `lc_badge variant: :primary` → `tone: :primary`.

#### Dialogs and sheets

- A `data-controller="lc-dialog"` host → remove it. The `lc-dialog` controller is gone.
- `data-action="lc-dialog#open"` → `data-lc-dialog-open="<id>"`.
- `data: { lc_dialog_target: "dialog" }` → delete it.
- `lc-dialog#close`, `lc-sheet#close`, and a `close_action:` that only closes →
  `data-lc-dialog-close`.
- `turbo:submit-end->lc-dialog#close` → `data-lc-dialog-close` on the form. It closes only after a
  successful save.
- A hand-added `lc-sheet#close` on `sheet.close` → delete it. `sheet.close` closes the sheet
  (wariwari `_transaction_modal_header.html.erb:31`).
- `data: { lc_dialog_target: "frame" }` on a frame with `src:` → `data: { lc_dialog_src: url }`.
- `lc_dialog kind: :context` → `variant: :context`.
- `side: :start` or `:end` on `lc_dialog` or `lc_sheet` → `edge:`.
- `wrapper_attributes:` on `lc_dialog`, and the `lc-dialog-host` class → delete them.
- `lc_sheet anchored:` and `surface:` → delete them. They raise.
- `data-lc-hotkeys-open` (`data: { lc_hotkeys_open: true }`) →
  `data: { lc_dialog_open: "lc-hotkeys" }`. The contract publishes the ids `lc-hotkeys` and
  `lc-confirm`.

#### Menus, popovers and tooltips

- `data-controller="lc-menu"` or `"lc-popover"`, or
  `wrapper_attributes: { data: { controller: … } }` → the `data-lc-menu` or `data-lc-popover`
  attribute. Targets and `lc-menu#…` actions keep working. The `lc-menu` and `lc-popover`
  controllers are gone.
- `getControllerForElementAndIdentifier(…, "lc-menu")` → `panelFor(element)` from
  `lostcoords/ui/helpers/panels` (wariwari `color_picker_controller.js:50`,
  `_member_row.html.erb:70`).
- Code that waits for the menu controller → delete it (shirabe `awaiting("lc-menu")`,
  `data-awaits`).
- `lc_menu` or `lc_popover wrapper_attributes:` → pass those attributes on the call (sagyocafe
  `_tips:20`, `_save:9`, `_wifi:3`, `_card:32`, `_avatar_field:10`; wariwari `_app_nav:74`,
  `_locale_switch:46`, `_transaction_modal_header:10`).
- `class:` on `lc_menu` or `lc_popover` meant for the panel → `panel_attributes: { class: }`
  (sagyocafe `_wifi:3`, `_card:32`; wariwari `_locale_switch:46`).
- `lc_split_button menu_attributes:` → `panel_attributes:` (wariwari `groups/index:31`,
  `_transactions:59`).
- `lc_menu_checkbox look:` → `variant:`.
- `lc_menu_option checkbox: true` → `lc_menu_checkbox`. It raises.
- With `tooltip:` on `lc_icon_button` (and its `_link_to` and `_to` forms), `lc_toggle` or
  `lc_toggle_to`: `data:`, `aria:`, `id:` or `disabled:` meant for the button →
  `button_attributes:` (sagyocafe `maps/_header:11`; shirabe `_conjugation_header:6`,
  `_reading_knowledge_chip:86`). `class:` now lands on the tooltip's wrapper.
- `--_lc-panel-from` → `--lc-panel-distance` and `--lc-panel-scale`, with `--lc-panel-duration`
  and `--lc-panel-ease` (shirabe `application.css:2316-2329`).
- `lc_emoji_picker lazy:` → delete it. To reach its controller, wait for
  `lc-emoji-picker:connect`.

#### Forms and buttons

- `lc_checkbox`, `lc_radio` or `lc_form_with card: true` → `variant: :card`.
- `lc_select selected:` → `value:`.
- `lc_select size: 3` → `input_attributes: { size: 3 }`, also on `form.select` and
  `form.text_field`.
- `wrapper_attributes: { class: }` on `lc_input`, `lc_select`, `lc_combobox` or `lc_tag_input` →
  `class:`. A `class:` meant for the control → `input_attributes: { class: }`.
- `data:` meant for the control on a checkbox, radio, switch, select, input with an icon, combobox
  or tag input → `input_attributes: { data: }` (wariwari `_selection_check.html.erb:6`,
  `calculators/_sheet.html.erb:126`; review `_locale_switch.html.erb:39`,
  `imports/_review.html.erb:68`).
- `lc_select_trigger active:` → `selected:`, and CSS `[data-active]` → `[data-selected]`
  (wariwari 3 calls).
- `lc_form_steps current: n` → `step: n`.
- `lc_button loading:` → `busy:`.
- A hand-built pending spinner, or `lc-pending:opacity-60` on `lc_button` → delete it. A pending
  button shows its own spinner (wariwari `groups/_create_form.html.erb:3`).
- `lc_copy_button disabled:`, `form:` or `aria:` → `button_attributes:`. `class:` lands on its
  root.
- `lc_avatar_upload trigger: :badge` → `:icon`.

#### Display

- `lc_alert` without `tone:` for an error → `tone: :destructive`. It now defaults to `:default`.
- `lc_toast` without `tone:` for a success → `tone: :success`. It now defaults to `:default`.
- `lc_link tone: :inherit` → `:default`.
- `lc_badge shape: :pill` → `:round`; `shape: :rounded` → delete it.
- `lc_icon_badge shape: :circle` → `:round`; `shape: :plain` → `variant: :plain`.
- `lc_icon_button shape: :circle` → `:round`.
- `lc_glass shape: :x` → `variant: :x`; `variant: :thick` → `max-sm:[--lc-glass-fill:…]`;
  `variant: :regular` → delete it.
- `lc_app_header glass: :bar` → `variant: :bar` (wariwari 2).
- `lc_collapsible card: false` → `variant: :plain` (sagyocafe 6, wariwari 5, shirabe 2).
- `lc_empty_state card: true` → `variant: :card` (sagyocafe 2). Its `class:` now lands on the card.
- `lc-card lc-card--padding-none p-6` → `lc_card padding: :lg`; with `p-5` → `lc_card`.
- `[--spacing-inset:…]` on a card → `[--lc-card-padding:…]`.
- Badge colour utilities → `--lc-badge-bg` and `--lc-badge-ink`.
- shirabe's `.lc-switch:not(:checked)` rule → delete it, or set `--lc-switch-track` and
  `--lc-switch-thumb`.
- `lc_lazy_frame error_attributes: { class: "p-4" }` → `padding: :sm`.

#### Lists, tables and navigation

- `lc_list_row href:, target:, rel:` → `link_attributes: { target:, rel: }` beside `href:`.
- wariwari's `.lc-list-group > li > .lc-list-row` corner fix → delete it.
- `lc_table class:` meant for the `<table>` → `table_attributes: { class: }`.
- `lc_table scroll_attributes:` → pass them to `lc_table`. They land on the outer element.
- `scroll_attributes: { class: "rounded-lg border" }` → `lc_table variant: :framed`.
- `nav.link current: true` → `current: :page`.
- `lc_stepper current: n` → `step: n`; `current: "name"` → `value: "name"`.
- `lc_tabs selected:` → `value:` (shirabe `_inspector.html.erb:106`).
- `lc_nav_list layout: :row` → `orientation: :horizontal`; `layout: :column` → delete it.
- `lc_nav_list dock: :sm` → `dock_until: :sm` (wariwari `groups/_tabs.html.erb:10`);
  `dock: true` → `dock_until: false`.
- `lc_section header: :from_sm` → `header_from: :sm` (wariwari `_spend.html.erb:20`).
- `lc_pager compact: true` → `variant: :icons`; `lc_docs_shell main:` → `main_attributes:`.

#### Search

- `lc_search lazy:` → delete it. Search always starts on first use.
- `lc_search prompt:` → delete it. It raises.
- `lc_search class: "[&>svg]:hidden [&>span]:truncate"` →
  `variant: :plain, class: "w-full min-w-0"`.
- `aria: { label: }` on `lc_search` meant for the trigger → `trigger_label:`. Attributes now land
  on the root.
- sagyocafe's `#map-search` rules → `anchored: true` and the `--lc-search-*` variables.

#### Classes and slots

- `lc-badge--pill` → `lc_badge shape: :round`; `lc-icon-badge--circle` →
  `lc_icon_badge shape: :round`; `lc-nav-list--row` → `lc_nav_list orientation: :horizontal`.
- `lc-nav-list--dock-sm`, `lc-nav-list--dock-md`, `lc-nav-list--dock-lg` →
  `lc-nav-list--dock-until-sm`, `-md`, `-lg`, which `lc_nav_list dock_until:` writes.
- `[data-slot]` selectors (rule 5 asks for variables instead) and tests that find a part by its
  slot:
  - `list-title`, `list-subtitle`, `list-icon`, `list-text`, `list-link` → `list-item-title`,
    `list-item-subtitle`, `list-item-icon`, `list-item-text`, `list-item-link`;
  - `list-heading`, `list-footnote` → `list-section-heading`, `list-section-footnote`;
  - `list-check` → `list-choice-check`;
  - `nav-link`, `nav-item`, `nav-label`, `nav-count`, `nav-group`, `nav-group-title`,
    `nav-indicator`, `nav-glass` → `nav-list-link`, `nav-list-item`, `nav-list-label`,
    `nav-list-count`, `nav-list-group`, `nav-list-group-title`, `nav-list-indicator`,
    `nav-list-glass`;
  - `picker-search`, `picker-tabs`, `picker-body`, `picker-footer` → `picker-panel-search`,
    `picker-panel-tabs`, `picker-panel-body`, `picker-panel-footer`;
  - `description-item`, `description-term`, `description-detail` → `description-list-item`,
    `description-list-term`, `description-list-detail`;
  - `hotkeys-combo`, `hotkeys-group`, `hotkeys-group-title`, `hotkeys-groups`, `hotkeys-key`,
    `hotkeys-keys`, `hotkeys-list`, `hotkeys-name`, `hotkeys-or`, `hotkeys-row` →
    `hotkeys-dialog-` with the same ending;
  - `form-step` → `form-steps-step`; `copy-button` → `copy`; `avatar-upload-badge` →
    `avatar-upload-icon`.

#### Events and JavaScript

- `lc-sheet:beforeclose` → `lc-sheet:before-close`.
- `lc:modalchange` → `lc:modal-change`.
- `showRequestToast` → `reportRequestFailure(element, { kind, retry })` from
  `lostcoords/ui/helpers/requests`.

### Changes


- The contract publishes `actions`: the controller actions an element of the app's may call
  (`lc-snap-sheet#settle`, `lc-avatar-upload#choose`, `lc-avatar-upload#color`). `assert_lc_views`
  accepts them and flags any other `lc-…#…` an app calls.
- Strict options: a keyword that no option of a helper takes raises, naming the option meant, unless
  it is an attribute of the element it lands on. Each component declares that element.
- `api.json` gives each helper its options with their values and defaults, its removed and
  deprecated options and its element, and each part its element and options.
- `assert_lc_views` (`Lostcoords::Ui::ViewCheck`) checks an app's views, helpers, scripts and
  stylesheets for the kit's rules and the general web rules, and gives each finding with its fix.
  It reads ERB as Ruby through Prism. An allowed finding needs a reason, and an entry that no
  finding needs fails.
- `assert_lc_contract` fails on the private `--_lc-*` variables.
- `assert_lc_page` and `assertPage` (`page_budget.mjs`) hold a page to budgets for HTML bytes,
  elements, Stimulus controllers, layout shift, long tasks, Back from the cache and the largest
  image's priority.
- `bin/rails g lostcoords_ui:agents` writes a block of at most 8 KB into the app's `AGENTS.md`, or
  replaces the one there: read the installed version's Markdown before using a helper or option,
  the README's rules, the option vocabulary, the Turbo and Stimulus rules, the checks to keep and an
  index of every helper's file in the gem. `assert_lc_agents` fails while the block is missing or
  from another version.
- New guide: [Fast pages](https://ui.lostcoords.com/fast-pages), on what makes an app's own pages
  feel fast, each item with the kit's tool and its check.
- `data-lc-dialog-open="<id>"` on any element opens `dialog#<id>`: `lc_dialog` with or without a
  trigger, `lc_sheet` or `lc_picker_panel`. `data-lc-dialog-close` closes the dialog that holds it.
- A Turbo frame in a dialog with `data-lc-dialog-src` loads as the dialog opens.
- `lc_dialog trigger:` takes rendered HTML, as a menu's does.
- The hotkeys dialog's id is always `lc-hotkeys`, and its list fills as it opens. The contract
  publishes the fixed dialog ids under `ids`.
- `lc_menu`, `lc_popover`, `lc_split_button` and the dock menu always run from the document. All
  modules together are about 4.5 KB smaller.
- `class:` places the outer element of `lc_checkbox`, `lc_radio`, `lc_switch`, `lc_select`,
  `lc_input`, `lc_combobox`, `lc_tag_input`, `lc_copy_button`, `lc_table`, `lc_menu`,
  `lc_popover`, `lc_split_button`, `lc_search` and of a control with `tooltip:`.
  `input_attributes:`, `button_attributes:`, `panel_attributes:` and `table_attributes:` reach
  the inner element.
- `shape:` is `:square` or `:round` on every helper that takes it.
- `lc_alert`, `lc_toast` and `lc_link` default to `tone: :default`, as the other components do.
- `current:` is `aria-current`: `true`, `false` or `:page`, and nav links and `lc_row_link` take
  `:auto`. A step's index is `step:`, and a chosen value is `value:`.
- `lc_list_row` and `lc_table` `padding:` take `:sm`, `:md`, `:lg` and `:none`, as `lc_card` does.
- `lc_card padding: :lg`; a card pads with `--lc-card-padding`.
- `lc_lazy_frame padding:` pads its placeholder, its failure row and its fallback link.
- `lc_table variant: :framed`.
- `lc_search variant: :plain` shows only its text. `lc_search` puts `class:` and its attributes on
  its root, and an open search restyles through `--lc-search-backdrop`, `--lc-search-bar-bg`,
  `--lc-search-bar-height` and `--lc-search-panel-bg`.
- A pending button (`lc_button busy:`, a submit button that Turbo is sending, or a link in flight)
  keeps its fill and width and shows a spinner over its content.
- New variables: `--lc-panel-distance`, `--lc-panel-scale`, `--lc-panel-duration`,
  `--lc-panel-ease`, `--lc-panel-exit-duration`, `--lc-switch-track`, `--lc-switch-thumb`,
  `--lc-switch-checked-track`, `--lc-switch-checked-thumb`, `--lc-badge-bg`, `--lc-badge-ink`,
  `--lc-spinner-color`, `--lc-spinner-track` and `--lc-card-padding`.
- Every slot starts with its component's name, and every multiword event verb has a hyphen.
- The 0.18.0 `removed` declarations are gone. A leftover old option now gets the strict-options
  error, which names the option meant.
- The README holds the rules, the option vocabulary, the components and what the kit gives an app;
  the guides hold the rest. Entries before 0.22.0 moved to `CHANGELOG-archive.md`.

### Fixed

- `lc_dialog trigger: false` rendered a dialog that nothing could open without a hand-wired
  `data-controller="lc-dialog"` host.
- A sheet's ✕ (`sheet.close`) closed nothing unless the caller wired it.
- An undeclared keyword rendered as an HTML attribute: `lc_badge variant: :primary` rendered
  `variant="primary"`, and `lc_toggle active:` caused a 500 error on every filtered stats page in
  wariwari.
- The list group's clip cut the inset focus ring at its corners.
- The unchecked switch track had a 1.5:1 contrast. It now has 3:1 on the page and on a card
  (WCAG 1.4.11).
- A card inside a `padding: :sm` card keeps its own padding.
- An Escape pressed just after a dialog's `close()`, before its `close` event, was lost to that
  dialog (wariwari #32).
- `warn_unsaved` asked "leave this page?" before a `turbo_stream.refresh` on a page that morphs,
  which keeps the form; a link to the same page still asks (wariwari #31).
- A context dialog loaded into `lc_modal_frame` opened unanchored; it opens beside the link that
  loaded it (wariwari #28).
- The work budgets' hide-and-show probe counted the toggled element's whole subtree; it counts
  only what it restyles past that element (wariwari #35). A failure reads "restyled N elements past
  its own M".
- The hotkeys dialog's button, pressed before the hotkeys code had loaded, opened an empty list; the
  press now waits for it.

wariwari can delete `keepThroughRefresh` (`transaction_form_controller.js:734-746`), `anchor()` and
`openMergeFrom` (`member_merge_controller.js`, `member_row_actions_controller.js:2,68`), the
`keep_editing` wait (`transaction_form_test.rb:443-450`) and `new_node: 350/150`
(`work_budget_test.rb:10-21`).

## 0.23.0

What sagyocafe, wariwari and shirabe asked for after 0.22.0. Nothing 0.22.0 published is removed.

### Upgrade

- A visit with no `data-lc-transition-name` element on screen no longer cross-fades → to keep a
  cross-fade on every visit, `lc_view_transition_meta_tag crossfade: true`.
- Turbo form submissions send an `Idempotency-Key` header (every method but GET) → nothing to do,
  or `data-lc-idempotency="false"` on a form that must send none.
- An app's own `html[data-motion="reduced"|"none"]` now drives the kit's motion and
  `motion-safe:`/`motion-reduce:` → check that the values it sets mean that.
- `showRequestToast` → `reportRequestFailure(element, { kind, status, url, retry })`.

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
- A skeleton outside a card takes `--lc-field-fill`, so it shows in a dialog or sheet whose fill is
  `--muted`.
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
- `lc_confirm_dialog` loads the dialog and sheet code when a confirm first opens, not on every page.
- The gem's JavaScript ships without comments; the repository's has them.
- Opt-in: `config.lostcoords_ui.delegated_panels = true` runs every menu and popover from the
  document, and `lazy: true` starts `lc_search` and `lc_emoji_picker` on first use (both the only
  way since 0.24.0).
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
one round trip, about thirty new components and behaviours, and a core of 14.8 KB gzipped. Nothing
is removed.

### Upgrade

- The Firefox floor rises from 121 to 128 → `allow_browser versions: Lostcoords::Ui::BROWSERS`
  (Safari 17.5 and Chrome 122 stay).
- A `pin` of yours for a kit module now wins over the kit's → delete one you didn't mean as an
  override.
- A system test that uses a lazily loaded feature at once → wait for it first:
  `await page.evaluate(() => import("lostcoords/ui").then((ui) => ui.started()))`, or Capybara's
  `evaluate_async_script` with the same call.
- A `disabled:` style for a button that sends a form → `lc-pending:`. The button is
  `aria-disabled` while it sends, so it keeps focus.
- A selector for the light theme that expects no `data-theme` → `[data-theme="light"]`.
  `lc_theme_script` writes it.
- Optional: `javascript_importmap_tags` → `lc_module_preload_tags` in the head and
  `lc_controller_preload_tags` at the end of the body (the Fast pages guide).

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
