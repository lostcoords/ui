# Copy button

Copy text or a live field value with animated confirmation and accessible feedback.

Online: https://ui.lostcoords.com/components/copy_button

## lc_copy_button

Rails:

```ruby
lc_copy_button(label = nil, value: nil, source: nil, share: nil, copied_label: "Copied", copied_status: nil, error_label: "Retry", reset_after: 2000, icon_only: false, icon_only_until: nil, icon: nil, block: false, keep_label: false, variant: nil, size: :md, button_attributes: {}, **attributes)
```

TypeScript:

`LcCopyButton`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcCopyButton({
  label,
  value = undefined,
  source = undefined,
  share = undefined,
  copiedLabel = "Copied",
  copiedStatus = undefined,
  errorLabel = "Retry",
  resetAfter = 2000,
  iconOnly = false,
  iconOnlyUntil = undefined,
  icon = undefined,
  block = false,
  keepLabel = false,
  variant = undefined,
  size = "md",
  buttonAttributes = {},
  ...attributes,
})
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
