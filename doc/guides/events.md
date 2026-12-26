# Events

A component tells the page what happened with a DOM event named `lc-<component>:<what>`. They are the kit's hook for your own code: the name, the keys of `event.detail`, whether it bubbles and whether it cancels are public, and each is held to the code by a test.

## Listen to an event

Listen with `addEventListener`, a Stimulus `data-action` or htmx's `hx-trigger`. An event that bubbles reaches the element you mark, however far inside the component it was dispatched, and the document. One that doesn't (a "no" under Bubbles below) reaches only its own element, so listen there.

```javascript
// The kit's events bubble unless the table says no, so one listener on the document hears them all.
document.addEventListener("lc-tabs:change", (event) => {
  console.log(event.detail.value)
})

// A cancelable event waits for its listeners, then does what it was about to do unless one cancels it.
document.addEventListener("lc-sheet:before-close", (event) => {
  if (hasUnsavedWork()) event.preventDefault()
})
```

## Stimulus

Name the event in `data-action`, `lc-combobox:change->filters#apply`, on the element that holds the component or any element around it.

```erb
<%= lc_form_with model: @filter, data: { controller: "filters", action: "lc-combobox:change->filters#apply" } do |form| %>
  <%= form.lc_combobox :city, src: cities_path %>
<% end %>
```

```javascript
import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  // The combobox's field holds the new value already: submit the form that holds it.
  apply(event) {
    this.element.requestSubmit()
  }
}
```

TypeScript:

## htmx

TypeScript only

Put `hx-trigger="lc-combobox:change"` on the form that holds the component. htmx listens for the event as for any other, and sends the form's fields, which hold the new value already.

```tsx
<form hx-get="/cities" hx-trigger="lc-combobox:change" hx-target="#results">
  <LcCombobox id="city" name="city" src="/cities" />
</form>
```

The kit listens for two events of its own on the document, `lc:toast` and `lc:announce`, which a script or an `HX-Trigger` header can send. The [htmx guide](https://ui.lostcoords.com/htmx) shows both.

Rails:

htmx is TypeScript only.

## Why the value travels in the form

A component with a value (a combobox, a select, an emoji picker, a file drop, an avatar upload, a reorder list) writes it to its field before it dispatches the event, so the form is complete the moment a listener runs. The kit doesn't ask you to read it from `event.detail` and put it into a request.

That keeps pages working under a strict content security policy: nothing needs an inline handler, `eval` or a script that builds a request from the detail. A form's own submit, Turbo, htmx and a Stimulus action that calls `requestSubmit()` all read the fields, and each works with `script-src 'self'` and a nonce. The detail still carries the value and what goes with it, for a listener that wants more, such as the option's `data`.

## When the page changes

Listen to `lc:leave` and `lc:arrive` on the document, not to your host's own events. `detail.target` is the document, or the frame or element that changes, and `detail.kind` says how. A page can send `leave` more than once as it goes, so a leave listener must be safe to repeat. `pagehide` sends `leave` with the kind `unload`, and `pageshow` from the back-forward cache sends `arrive` with `restore`.

Rails:

| Event | Kind | Turbo event |
| --- | --- | --- |
| `lc:visit` | `-` | turbo:visit, with the link of turbo:click |
| `lc:leave` | `cache` | turbo:before-cache |
| `lc:leave` | `render` | turbo:before-render |
| `lc:leave` | `frame` | turbo:before-frame-render |
| `lc:leave` | `morph` | turbo:before-morph-element, for an element a module watches |
| `lc:arrive` | `load` | turbo:load |
| `lc:arrive` | `render` | turbo:render |
| `lc:arrive` | `morph` | turbo:morph |
| `lc:arrive` | `frame` | A frame's new content is in, before the paint |
| `lc:arrive` | `stream` | A stream action has rendered |

TypeScript:

| Event | Kind | htmx event |
| --- | --- | --- |
| `lc:visit` | `-` | htmx:before:swap into the body |
| `lc:leave` | `render` | htmx:before:swap into the body, or htmx:before:history:restore; inside a view transition, htmx:before:viewTransition |
| `lc:leave` | `morph` | A morph swap, for an element a module watches |
| `lc:arrive` | `render` | Inside a view transition, once its swap is in |
| `lc:arrive` | `load` | htmx:after:swap into the body |
| `lc:arrive` | `morph` | htmx:after:swap of a morph |
| `lc:arrive` | `frame` | htmx:after:swap into another target |
| `lc:arrive` | `stream` | htmx:after:swap of an out-of-band swap |

Back in htmx 4 fetches the page again, so nothing is cached and there is no `cache` kind.

## Cancelling an event

An event marked cancelable is dispatched before the kit acts, and the kit skips the action when a listener calls `event.preventDefault()`. The others only report what happened: cancelling them does nothing, and the kit dispatches them without the flag. An event that bubbles can be cancelled from any element around its target.

`lc-search:connect` and `lc-emoji-picker:connect` are internal: the kit uses them to learn that a lazily loaded controller is ready. They are in the contract, so they don't disappear unannounced, and they are not for an app to listen for.

## Events by component

Each row is one event: the keys of its `detail`, whether it bubbles and whether it is cancelable. An event with no detail has none to read. `assert_lc_contract` checks your own code against these names.

### Avatar Upload

Documented on the [Avatar upload](https://ui.lostcoords.com/components/avatar_upload#lc_avatar_upload) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-avatar-upload:change` | A picture is chosen, cropped or removed | `file`: The File, or null once removed | yes | no |
| `lc-avatar-upload:initials` | The initials follow the typed name | `name`: The name typed; `initials`: The initials shown; a listener may replace them | yes | no |

### Carousel

Documented on the [Carousel](https://ui.lostcoords.com/components/carousel#lc_carousel) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-carousel:change` | Another slide is shown | `index`: The slide's position, from 0 | yes | no |

### Combobox

Documented on the [Combobox](https://ui.lostcoords.com/components/combobox#lc_combobox) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-combobox:change` | A choice is made or removed; the field holds it already | `value`: The chosen value (single choice); `label`: Its label (single choice); `values`: Every chosen value (multiple choice); `option`: The option element, or null; `data`: The option's own data-* attributes | yes | no |

### Copy Button

Documented on the [Copy button](https://ui.lostcoords.com/components/copy_button#lc_copy_button) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-copy:before-share` | The share sheet is about to open; cancel it to copy instead | `data`: The ShareData offered | yes | yes |
| `lc-copy:copied` | The text is on the clipboard | `text`: The text copied | yes | no |
| `lc-copy:error` | Neither sharing nor copying worked | `error`: The error thrown | yes | no |
| `lc-copy:shared` | The share sheet was used | `data`: The ShareData shared | yes | no |

### Dialog

Documented on the [Dialog](https://ui.lostcoords.com/components/dialog#lc_dialog) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-dialog:close` | The dialog has closed | None | yes | no |
| `lc-dialog:open` | The dialog has opened | None | yes | no |
| `lc-dialog:step` | Review, Back or Escape changed the step in the open dialog | `step`: The step now showing, review or details | yes | no |

### Emoji Picker

Documented on the [Emoji picker](https://ui.lostcoords.com/components/emoji#lc_emoji_picker) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-emoji-picker:change` | An emoji is chosen; its radio is checked already | `value`: The emoji | yes | no |
| `lc-emoji-picker:connect` (internal) | The lazily loaded picker is ready | None | yes | no |

### File Drop

Documented on the [Field](https://ui.lostcoords.com/components/field#lc_file_drop) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-file-drop:change` | Files are added or removed; the input holds them already | `files`: The Files now chosen | yes | no |

### Form steps

Documented on the [Stepper](https://ui.lostcoords.com/components/stepper#lc_stepper) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-form-steps:change` | Another step is shown | `index`: The step's position, from 0; `id`: Its id | yes | no |
| `lc-form-steps:left` | A step was left, on the step itself | `index`: The step's position, from 0; `id`: Its id | yes | no |
| `lc-form-steps:shown` | A step was shown, on the step itself | `index`: The step's position, from 0; `id`: Its id | yes | no |

### Forms

Documented on the [Field](https://ui.lostcoords.com/components/field#lc_form_with) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-draft:restore` | A saved draft was put back | `names`: The fields restored | yes | no |
| `lc-optimistic:reverted` | An optimistic change was undone after a failure; cancel it to show no toast | `status`: The HTTP status, or null; `error`: The error thrown, or null | yes | yes |
| `lc-unsaved:change` | The form became dirty or clean | `dirty`: Whether it has unsaved changes | yes | no |
| `lc-validate:end` | A live validation has been answered | `names`: The fields checked; `success`: Whether the form was updated from the answer; `response`: The Response, or null; `error`: The error thrown, or null | yes | no |
| `lc-validate:start` | A live validation is about to be sent; cancel it to skip the request | `names`: The fields checked | yes | yes |

### Hotkeys Dialog

Documented on the [Hotkeys](https://ui.lostcoords.com/components/hotkeys#lc_hotkeys_dialog) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-hotkey:fire` | A hotkey is about to act; cancel it to do nothing | `hotkey`: The sequence pressed, such as "g i" | yes | yes |

### Infinite Scroll

Documented on the [Infinite scroll](https://ui.lostcoords.com/components/infinite_scroll#lc_infinite_scroll) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-infinite-scroll:load` | A page of items was added | `count`: How many arrived; `items`: The elements added | yes | no |

### Menu

Documented on the [Menu](https://ui.lostcoords.com/components/menu#lc_menu) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-menu:before-open` | The menu is about to open; cancel it to keep it shut | `panel`: The menu panel; `opener`: The element that opened it, or null | yes | yes |
| `lc-menu:check` | A checkbox item toggled | `checked`: Whether it is now checked | yes | no |
| `lc-menu:choose` | A radio item was chosen | `value`: The item's value, or null | yes | no |
| `lc-menu:close` | The menu has closed | None | yes | no |
| `lc-menu:open` | The menu has opened | None | yes | no |

### Modal Frame

Documented on the [Dialog](https://ui.lostcoords.com/components/dialog#lc_modal_frame) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-remote-dialog:before-open` | Sent from the link before the shell is found. Cancel to leave the link to its usual navigation. | `opener`: The link that was activated; `url`: Its absolute URL | yes | yes |
| `lc-remote-dialog:error` | The current body failed to load. Cancel to handle the failure yourself. | `url`: The URL requested; `kind`: redirect, network, timeout, server or payload; `status`: HTTP status, or null when unavailable; `retry`: Function that retries the current load, or null when a retry is unavailable | yes | yes |
| `lc-remote-dialog:load` | The remote body was installed. | `url`: The URL requested; `duration`: Milliseconds from activation or retry to installation; `bytes`: Decoded HTML bytes; `serverTiming`: The Server-Timing header, or null when unavailable | yes | no |

### Panels

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc:before-open` | Some panel is about to open, so others can close | `source`: The panel opening | no | no |

### Popover

Documented on the [Popover](https://ui.lostcoords.com/components/popover#lc_popover) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-popover:before-open` | The popover is about to open; cancel it to keep it shut | `panel`: The popover panel; `opener`: The element that opened it, or null | yes | yes |
| `lc-popover:close` | The popover has closed, however it closed | None | yes | no |
| `lc-popover:open` | The popover has opened | None | yes | no |

### Reorder

Documented on the [Reorder](https://ui.lostcoords.com/components/reorder#lc_reorder) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-reorder:change` | An item was moved; the order field holds it already | `item`: The element moved; `from`: Its old index; `to`: Its new index; `order`: Every item's value, in order | yes | no |

### Reveal on scroll

Documented on the [Reveal](https://ui.lostcoords.com/components/reveal#lc_reveal) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-in-view:enter` | The element came into view | None | yes | no |
| `lc-in-view:leave` | The element left the view | None | yes | no |

### Search

Documented on the [Search](https://ui.lostcoords.com/components/search#lc_search) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-search:connect` (internal) | The lazily loaded search is ready | None | yes | no |
| `lc-search:query` | The query changed; cancel it to search yourself | `query`: The text typed; `results`: The results element | yes | yes |

### Select and modals

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-selection:change` | An option of a select is chosen; its field holds it already | `value`: The chosen value | yes | no |
| `lc:arrive` | A page was restored or a region changed in place, on the document | `target`: The document, or the frame or morphed element; `kind`: restore, load, render, morph, frame or stream | no | no |
| `lc:leave` | A page or region is about to be replaced or cached, on the document; it may fire more than once | `target`: The document, or the frame or morphed element; `kind`: unload, cache, render, frame or morph; `incoming`: The page's new body, or a morphed element's new one, when known | no | yes |
| `lc:modal-change` | A modal opened or closed anywhere, on the document | None | no | no |
| `lc:visit` | A visit to another page starts, on the document, before the page leaving is captured; set detail.transition to have the host swap it under a view transition | `url`: The address visited; `action`: advance, replace or restore; `source`: The link or element that asked for the visit, or null; `transition`: Whether the host swaps the page under a view transition; a listener sets it | no | no |

### Sheet

Documented on the [Dialog](https://ui.lostcoords.com/components/dialog#lc_sheet) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-sheet:before-close` | The sheet is about to close; cancel it to keep it open | `value`: What closed it, such as the button's value | yes | yes |
| `lc-sheet:exit` | The sheet has finished leaving | None | no | no |

### Snap Sheet

Documented on the [Snap sheet](https://ui.lostcoords.com/components/snap_sheet#lc_snap_sheet) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-snap-sheet:settle` | Asks the sheet to move to a rest (settleSheet sends it) | `snap`: The rest to move to; `from`: The rests it moves from, or undefined | no | no |
| `lc-snap-sheet:snap` | The sheet came to rest | `snap`: The rest it settled at | yes | no |

### Table

Documented on the [Table](https://ui.lostcoords.com/components/table#lc_table) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-table:change` | The selected rows changed | `values`: The selected rows' values; `matching`: Whether every row the filter matches is selected | yes | no |

### Tabs

Documented on the [Tabs](https://ui.lostcoords.com/components/tabs#lc_tabs) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-tabs:change` | A tab is selected | `value`: The tab's data-value | yes | no |

### Theme

Documented on the [Theme switcher](https://ui.lostcoords.com/components/theme#lc_theme_script) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-theme:change` | The theme changed | `choice`: light, dark or system; `theme`: light or dark, as shown | yes | no |

### Toasts and failed requests

Documented on the [Toast](https://ui.lostcoords.com/components/toast#lc_toast) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-request:failed` | A request failed; cancel it to show no toast | `kind`: server, network, timeout, session, too_large, throttled, unavailable or page; `status`: The HTTP status, or null; `url`: The request's address; `retry`: A function that sends it again, or null; `retryAfter`: Seconds to wait, or null; `attempts`: How many were sent, or null; `form`: The form that sent it, or null | yes | yes |
| `lc-toast-region:toggle` | A toast region opened or emptied | `open`: Whether a toast is showing or held | no | no |
| `lc:announce` | Reads a message out to screen readers, on the document, from a script or a server's HX-Trigger header, with nothing shown. Text only | `message`: What is read out (value when HX-Trigger gives a bare string); `politeness`: polite or assertive; polite when absent | no | no |
| `lc:toast` | Shows a toast in the page's region, on the document, from a script or a server's HX-Trigger header; with no region it does nothing. Text only: the message is never HTML, and the detail has no target key | `message`: What it says; `tone`: default, primary, success, warning or destructive; default when absent; `timeout`: Milliseconds it stays; by default 5 to 10 seconds by its length, and 0 (until closed) when destructive | no | no |

### Toggle

Documented on the [Toggle](https://ui.lostcoords.com/components/toggle#lc_toggle) page.

| Event | When | Detail | Bubbles | Cancelable |
| --- | --- | --- | --- | --- |
| `lc-toggle:change` | The toggle was pressed or released | `pressed`: Whether it is pressed now | yes | no |

Online: https://ui.lostcoords.com/events
