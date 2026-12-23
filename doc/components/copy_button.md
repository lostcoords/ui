# Copy button

Copy text or a live field value with animated confirmation and accessible feedback.

Online: https://ui.lostcoords.com/components/copy_button

## lc_copy_button

Rails:

```ruby
lc_copy_button(label = nil, value: nil, source: nil, share: nil, copied_label: "Copied", copied_status: nil, error_label: "Retry", reset_after: 2000, icon_only: false, icon_only_until: nil, icon: nil, block: false, keep_label: false, variant: nil, size: :md, button_attributes: {}, **attributes)
```

TypeScript:

`LcCopyButton`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcCopyButton label value? source? share? copiedLabel="Copied" copiedStatus? errorLabel="Retry" resetAfter={2000} iconOnly={false} iconOnlyUntil? icon? block={false} keepLabel={false} variant? size="md" buttonAttributes={{}} {...attributes} />
```

- `block:` Fills the width of its row
- `button_attributes:` Attributes for the <button> inside, such as disabled: or form:; class: and the rest land on the root around it and the fallback field
- `copied_label:` What it says once copied
- `copied_status:` What a screen reader hears once copied, such as "Link copied"; copied_label: by default. The button holds the width of its longest label, so a long status here keeps it narrow
- `error_label:` What it says when copying failed
- `icon:` The Heroicon it rests on; document-duplicate to copy, arrow-up-on-square to share
- `icon_only:` true for an icon button, ghost unless variant: says otherwise; the label stays its name
- `icon_only_until:` (:sm, :md, :lg) Shows only the icon, as a square button, below this breakpoint, where icon_only: does at every width; the label stays its name
- `keep_label:` Shows its label in every state, the icon alone saying copied or failed and the status saying it in words, so the button keeps its label's width
- `reset_after:` Milliseconds before it reads as before
- `share:` { title:, text:, url: } for the device's share sheet, where the browser has one; elsewhere it copies value:, which is url: or text: by default
- `size:` (:sm, :md, :lg) As on lc_button
- `source:` The id of the element whose text it copies, instead of value:
- `value:` The text it copies
- `variant:` (:primary, :secondary, :outline, :ghost, :glass, :inset) As on lc_button; secondary, or ghost with icon_only:

Events: `lc-copy:before-share`, `lc-copy:copied`, `lc-copy:error`, `lc-copy:shared`

## Keyboard and ARIA

- `role=status`: Reads out that the text was copied, or that copying failed
- `aria-busy`: On the button while it copies, or while the share sheet is open
- `readonly`: Where the clipboard refuses, a read-only field beside the button holds the text, selected, until the next press

## Examples

Labels, icons and disabled controls:

Rails:

```erb
<%= lc_copy_button value: "https://ui.lostcoords.com", variant: :primary %>
<%= lc_copy_button "Copy link", value: "https://ui.lostcoords.com", copied_label: "Link copied" %>
<%= lc_copy_button "Copy link", value: "https://ui.lostcoords.com", icon_only: true %>
<%= lc_copy_button value: "Unavailable", button_attributes: { disabled: true } %>
```

TypeScript:

```tsx
<LcCopyButton value="https://ui.lostcoords.com" variant="primary" />
<LcCopyButton label="Copy link" value="https://ui.lostcoords.com" copiedLabel="Link copied" />
<LcCopyButton label="Copy link" value="https://ui.lostcoords.com" iconOnly />
<LcCopyButton value="Unavailable" buttonAttributes={{ disabled: true }} />
```

Share a project from a dialog:

Rails:

```erb
<%= lc_toast_region id: "my-copy_button-toasts" %>
<div data-controller="share-dialog" data-action="lc-copy:copied->share-dialog#result lc-copy:error->share-dialog#result" data-share-dialog-region-value="my-copy_button-toasts">
  <%= lc_dialog id: "my-copy_button-share", label: "Share project", title: "Share project" do %>
    <%= lc_copy_button "Copy link", value: "https://example.com/projects/42", copied_label: "Link copied" %>
  <% end %>
  <template data-share-dialog-target="failure">
    <%= lc_toast tone: :destructive do |toast| %>
      <% toast.action { lc_button "Retry", size: :sm, variant: :secondary, data: { lc_dialog_open: "my-copy_button-share" } } %>
      Couldn’t copy the link.
    <% end %>
  </template>
</div>
```

TypeScript:

```tsx
<LcToastRegion id="my-copy_button-toasts" />
<div
  data-controller="share-dialog"
  data-action="lc-copy:copied->share-dialog#result lc-copy:error->share-dialog#result"
  data-share-dialog-region-value="my-copy_button-toasts"
>
  <LcDialog id="my-copy_button-share" label="Share project" title="Share project">
    <LcCopyButton label="Copy link" value="https://example.com/projects/42" copiedLabel="Link copied" />
  </LcDialog>
  <template data-share-dialog-target="failure">
    <LcToast tone="destructive">
      <LcToast.Action> <LcButton size="sm" variant="secondary" data-lc-dialog-open="my-copy_button-share">Retry</LcButton> </LcToast.Action> Couldn’t copy the link. 
    </LcToast>
  </template>
</div>
```

share_dialog_controller.js:

```js
import { Controller } from "@hotwired/stimulus"

// Listen on this page’s share control, never on the next page. The open dialog owns its
// feedback. If it closed during the write, only the surviving page reports the result.
export default class extends Controller {
  static targets = ["failure"]
  static values = { region: String }

  connect() {
    this.idle = this.element.querySelector('[data-slot="copy"]').cloneNode(true)
  }

  result({ target, type }) {
    if (!this.element.isConnected || target.closest("dialog[open]:not([data-closing])")) return
    // Reopening must not replay the hidden status or reveal a previous manual-copy field.
    target.replaceWith(this.idle.cloneNode(true))
    if (type === "lc-copy:error") {
      document.getElementById(this.regionValue).append(this.failureTarget.content.cloneNode(true))
    } else {
      document.dispatchEvent(
        new CustomEvent("lc:toast", { detail: { message: "Link copied", tone: "success" } }),
      )
    }
  }
}
```
