# JavaScript

Your own scripts beside the kit.

## Stimulus beside the kit

The kit attaches its own controllers: a helper renders the markup that starts its behaviour, and the behaviour loads the first time that markup is on the page. Don't write `data-controller="lc-…"` by hand or call a kit controller's methods. Open a dialog with `data-lc-dialog-open="<id>"` on any element, close it with `data-lc-dialog-close`, and reach a menu or popover through `panelFor(element)`. The views check flags hand wiring (see the [Checks and testing guide](https://ui.lostcoords.com/testing#views)). For your own controllers:

- **State in attributes**: Keep a controller's state in an attribute (`data-picked`, `aria-expanded`, `hidden`), not in a class or a variable: the stylesheet reads it with a variant, the server can render it, and `host.keep` keeps it through a refresh.
- **Clean up in disconnect**: Whatever `connect()` adds (a listener on the document or window, an observer, a timer, a `host.keep` or `registerDismissable` release) `disconnect()` removes. A morph, a frame and a visit connect and disconnect controllers many times.
- **One listener for many rows**: Put one controller on the list and read the row from `event.target.closest(…)`, rather than a controller on every row: rows a stream adds work at once, and the [Performance guide](https://ui.lostcoords.com/performance#wiring) shows what it saves.
- **A late controller in a dialog**: Controllers load lazily, so one inside a dialog the kit opened (a frame's answer with `open: true`, `data-lc-dialog-open`) can connect after the dialog opened. Call `registerDialog` in `connect()` when `dialog.open`, and otherwise on `lc-dialog:open`.

```javascript
// app/javascript/controllers/trip_form_controller.js, on a form inside an lc_dialog
import { Controller } from "@hotwired/stimulus"
import { registerDialog } from "lostcoords/ui/helpers/dialog"
import { ask } from "lostcoords/ui/helpers/confirm"

export default class extends Controller {
  connect() {
    this.dialog = this.element.closest("dialog")
    this.dialog.addEventListener("lc-dialog:open", this.register)
    if (this.dialog.open) this.register()
  }

  disconnect() {
    this.dialog.removeEventListener("lc-dialog:open", this.register)
  }

  // Escape, the backdrop, a swipe and the ✕ now ask this close.
  register = () => registerDialog(this.dialog, { close: this.close })

  close = async () => {
    if (this.element.hasAttribute("data-lc-dirty") && !(await ask("Discard this trip?", { accept: "Discard", destructive: true }))) return
    this.dialog.close()
  }
}
```

## Dialogs, menus and popovers from your code

Everything that opens is in the browser's top layer, so nothing needs a `z-index`. Dialogs, sheets and picker panels are modal `<dialog>`s; menus, popovers and tooltips are `popover="manual"` panels placed beside their trigger, and run from the document (`data-lc-menu`, `data-lc-popover`), so a list with a menu on every row costs nothing until one is pressed. One dismiss stack orders them all: Escape, Back and a press outside close the overlay opened last, and only that one. A closed overlay hands focus back to what opened it. While a modal is open the page behind can't scroll (`html[data-lc-scroll-lock]`). From a controller, `openDialog`, `closeDialog` and `panelFor` reach the kit's overlays, and `registerDismissable` joins one of your own to the stack (see the table below).

`trigger: false` (`trigger={false}` in TSX) renders a dialog, menu or popover without its trigger. A dialog opens from any element with `data-lc-dialog-open`. A menu or popover renders inside a host with `data-lc-menu` (`data-lc-popover`), and on Rails `lc_menu_trigger_attributes(id)` (`lc_popover_trigger_attributes`) gives any element in it the trigger's wiring, so one panel serves a whole list. The panel opens beside the trigger pressed, and `lc-menu:before-open` names it as `opener`, to fill the panel for it.

Rails:

```erb
<%# Any element opens a dialog by its id; the kit's own listener on the document does the rest. %>
<%= lc_dialog id: "invite", title: "Invite people", trigger: false do %>…<% end %>
<%= lc_button "Invite", data: { lc_dialog_open: "invite" } %>

<%# One menu for every row: the host runs it from the document, each row's button opens it. %>
<div data-lc-menu data-controller="rows" data-action="lc-menu:before-open->rows#fill">
  <% @expenses.each do |expense| %>
    <%= lc_icon_button "Actions for #{expense.title}", icon: "ellipsis-horizontal", **lc_menu_trigger_attributes("expense-actions", data: { id: expense.id }) %>
  <% end %>
  <%= lc_menu id: "expense-actions", label: "Expense actions", trigger: false do %>
    <%= lc_menu_option "Edit", data: { rows_target: "edit" } %>
  <% end %>
</div>
```

TypeScript:

```tsx
{/* Any element opens a dialog by its id; the kit's own listener on the document does the rest. */}
<LcDialog id="invite" title="Invite people" trigger={false}>…</LcDialog>
<LcButton data-lc-dialog-open="invite">Invite</LcButton>
```

`lc-dialog:open` and `:close`, `lc-menu:open`, `:close` and `:choose`, and `lc-popover:open` and `:close` bubble from the element; `lc:modal-change` fires on the document when the top modal changes. A sheet dispatches a cancelable `lc-sheet:before-close` with `{ value }` before every close.

## Hotkeys

`data-lc-hotkey` takes [@github/hotkey](https://github.com/github/hotkey)'s syntax: a key (`"3"`), a sequence (`"g d"`), a combination (`"Mod+k"`, ⌘ on Apple platforms and Ctrl elsewhere) and alternatives after commas. One listener on the document clicks the element, or focuses it if it is a field, after a cancelable `lc-hotkey:fire`.

Rails:

```erb
<%= lc_button_link_to "Dashboard", dashboard_path, data: { lc_hotkey: "g d", lc_hotkey_group: "Go to" } %>
<%= lc_button_to "Good", grade_path(card, grade: 3), data: { lc_hotkey: "3" } %>
<%= lc_button "Send", type: :submit, data: { lc_hotkey: "Mod+Enter", lc_hotkey_fields: true } %>
```

TypeScript:

```tsx
<LcButtonLinkTo url="/dashboard" data-lc-hotkey="g d" data-lc-hotkey-group="Go to">Dashboard</LcButtonLinkTo>
<LcButton type="submit" data-lc-hotkey="Mod+Enter" data-lc-hotkey-fields>Send</LcButton>
```

It skips an element that is hidden, disabled, inert or behind a modal dialog, and keys typed in a field, unless the element has `data-lc-hotkey-fields`. Each element gets `aria-keyshortcuts` in the reader's platform's keys; ARIA can't say a sequence, so a sequence gets none. `?` opens `lc_hotkeys_dialog` (`<LcHotkeysDialog>`), which lists the shortcuts a person can use now, grouped by `data-lc-hotkey-group`; `data-lc-dialog-open="lc-hotkeys"` opens it too, even before the hotkeys code has loaded: the press waits for it.

## In view

The kit sets `data-lc-in-view` on any element with `data-lc-in-view-watch` while it is on screen (`data-lc-in-view-threshold`, `-margin`, `-once`), whether the server rendered it or a script added it, from one shared IntersectionObserver, and dispatches `lc-in-view:enter` and `:leave`. `lc_reveal` (`<LcReveal>`) is built on it. Use it rather than an observer of your own. The mark is a fact about the screen, so it is the same under reduced motion; add `data-lc-in-view-motion` to an element whose mark only starts motion (a picture that plays on entering view) and it isn't watched, so it never starts, when the device asks for reduced motion or `<html data-motion="reduced">` or `"none"` is set.

Rails:

```erb
<%# data-lc-in-view is on the element while it is on screen. %>
<div data-lc-in-view-watch data-lc-in-view-once class="motion-safe:opacity-0 motion-safe:in-data-lc-in-view:opacity-100 transition-opacity">…</div>
```

TypeScript:

```tsx
{/* data-lc-in-view is on the element while it is on screen. */}
<div data-lc-in-view-watch data-lc-in-view-once class="motion-safe:opacity-0 motion-safe:in-data-lc-in-view:opacity-100 transition-opacity">…</div>
```

## When the page changes

Listen on the document for `lc:arrive` to set up and `lc:leave` to tidy up. Both carry `detail.target`. On htmx, also run setup once when the client module loads. The initial document is already there before any swap. Make setup safe to call again on the same element. The [Events guide](https://ui.lostcoords.com/events#lifecycle) lists what sends each.

## The JavaScript API

The host import is all most apps need: `import "lostcoords/ui"` on Rails, `import "@lostcoords/ui/hosts/htmx"` on TypeScript. Your own controllers may also import the modules below. On TypeScript each is `@lostcoords/ui/helpers/<name>`. They are in the contract (`javascript` in [/contract.json](https://ui.lostcoords.com/contract.json)), so a release keeps each until a breaking release removes it. Every other module under `lostcoords/ui/helpers`, and every other export of these, is the kit's own and may change in any release.

| Module | Exports |
| --- | --- |
| `@lostcoords/ui/jsx` | SAFE: Symbol.for("lostcoords.html"), the marker of HTML a JSX runtime writes as it is; connectLocale(() => locale, overrides?) and connectHost(() => host): what a render reads, called at render time; lcMenuTriggerAttributes(...) and lcPopoverTriggerAttributes(...): the attributes to spread on your own element that opens an LcMenu or LcPopover rendered with trigger={false} |
| `lostcoords/ui` | started(): resolves once every behaviour the page asked for has started |
| `lostcoords/ui/helpers/announce` | announce(text, politeness): says text to screen readers |
| `lostcoords/ui/helpers/catalog_picker` | CatalogPicker: a controller to extend for a picker over a long catalog, in an lc_picker_panel |
| `lostcoords/ui/helpers/collapsible` | delegateCollapsibles() |
| `lostcoords/ui/helpers/confirm` | ask(message, { description, accept, destructive, anchor }) resolves to whether the person accepted; confirm for Turbo.config.forms.confirm |
| `lostcoords/ui/helpers/controller` | LcController: the base of the kit's controllers (static attrs, static on, part, parts, listen, keepAttributes, setup, teardown, pageLeaving); see Writing a controller in the README |
| `lostcoords/ui/helpers/copy` | delegateCopy() |
| `lostcoords/ui/helpers/dialog` | openDialog(dialog, { anchor }), closeDialog(dialog), showDialog, registerDialog(dialog, { close, restoreFocus }), anchorDialog |
| `lostcoords/ui/helpers/disabled` | guardDisabled() |
| `lostcoords/ui/helpers/dismiss_stack` | registerDismissable({ element, close }): Escape, Back and a press outside close it; returns the release |
| `lostcoords/ui/helpers/drag` | trackDrag(element, options) and project, nearest, rubberBand, pace, sheetDuration for a sheet of your own |
| `lostcoords/ui/helpers/floating_panel` | FloatingPanel: a controller to extend for a trigger and a panel beside it; mark its panel `<div popover data-slot="panel">` and ViewCheck lets it pass |
| `lostcoords/ui/helpers/focus` | currentOpener, returnFocus and settleFocus, for an overlay of your own |
| `lostcoords/ui/helpers/host` | host: keep(element, names) keeps attributes through a render and returns the release; visit(url) goes through the page's host; lc:leave and lc:arrive on document carry detail.target |
| `lostcoords/ui/helpers/in_view` | delegateInView() |
| `lostcoords/ui/helpers/keyboard` | keyboardInset(): what a phone's on-screen keyboard takes of the screen, as { keyboard, covered, height }; watchKeyboard(callback): calls back when that changes, for a surface of your own fixed to the bottom edge |
| `lostcoords/ui/helpers/modal_frame` | showAddress(url): the address bar and Turbo take url as the page shown |
| `lostcoords/ui/helpers/panels` | panelFor(element): the menu or popover around element (open, close, toggle, isOpen); delegatePanels() |
| `lostcoords/ui/helpers/place` | place(panel, anchor, options): places a panel beside its anchor; returns the release |
| `lostcoords/ui/helpers/remote_dialog` | prepareRemoteDialog(opener, { ttl }), invalidateRemoteDialog(opener): prepare or discard a remote body GET |
| `lostcoords/ui/helpers/requests` | reportRequestFailure(element, { kind, status, url, retry }); showRevertedToast(); delegateRequests() |
| `lostcoords/ui/helpers/root_language` | guardRootLanguage() |
| `lostcoords/ui/helpers/snap_sheet` | isDrawnAsSheet(element), restingHeight(element), settleSheet(element, rest, { from }): moves a snap sheet to a rest, only from the rests in from |
| `lostcoords/ui/helpers/theme` | setTheme(choice), themeChoice(), resolveTheme(choice) |
| `lostcoords/ui/helpers/tooltip` | delegateTooltips() |
| `lostcoords/ui/helpers/top_layer` | showPopover(element), hidePopover(element) |
| `lostcoords/ui/helpers/viewport` | isSheetViewport(), prefersReducedMotion() |

Online: https://ui.lostcoords.com/javascript
