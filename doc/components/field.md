# Field

Labels, controls and validation that stay connected.

Online: https://ui.lostcoords.com/components/field

## lc_field

Rails:

```ruby
lc_field(label:, id:, hint: nil, error: nil, required: false, optional: false, size: :md, **attributes, &block)
```

TypeScript:

`LcField`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcField({
  label,
  id,
  hint = undefined,
  error = undefined,
  required = false,
  optional = false,
  size = "md",
  ...attributes,
  children,
})
```

- `error:` A message or a list of them, such as record.errors.full_messages_for(:name); marks the control invalid
- `hint:` A line under the control that describes it
- `id:` The control's id, which the label, hint and error follow
- `label:` The label
- `optional:` Says "(optional)" after the label, for a form whose fields are mostly required
- `required:` Marks the control required
- `size:` (:md, :sm) sm is the compact field for dense forms, with a caption label closer to its control

## lc_fieldset

Rails:

```ruby
lc_fieldset(legend:, id: nil, hint: nil, error: nil, size: :md, skip_if: nil, **attributes, &block)
```

TypeScript:

`LcFieldset`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcFieldset({
  legend,
  id = undefined,
  hint = undefined,
  error = undefined,
  size = "md",
  skipIf = undefined,
  ...attributes,
  children,
})
```

- `error:` As on lc_field; marks the fieldset data-invalid
- `hint:` As on lc_field
- `id:` With an id, aria-describedby points at the hint and error
- `legend:` Names the group
- `size:` (:md, :sm) As on lc_field
- `skip_if:` A CSS selector: inside lc_form_steps, while it matches in the form the fieldset is hidden and disabled, so its fields neither stop Next nor submit

## lc_error_summary

Rails:

```ruby
lc_error_summary(errors, title: "There is a problem", **attributes)
```

TypeScript:

`LcErrorSummary`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcErrorSummary({ errors, title = "There is a problem", ...attributes })
```

- `title:` The alert's title

## lc_form_with

Rails:

```ruby
lc_form_with(variant: :default, padding: :md, gap: nil, html: {}, validate: false, warn_unsaved: false, draft: false, auto_submit: false, optimistic: nil, **attributes, &block)
```

TypeScript:

`LcFormWith`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcFormWith({
  variant = "default",
  padding = "md",
  gap = undefined,
  html = {},
  validate = false,
  warnUnsaved = false,
  draft = false,
  autoSubmit = false,
  optimistic = undefined,
  ...attributes,
  children,
})
```

- `auto_submit:` (false, true, HTML, :change, :connect) Submits it through Turbo as a field changes: true, or the milliseconds to wait after the last key (300 by default). A change waits for the request in flight. :change sends a text field only once it has changed (it lost focus, or Enter), never while typing; :connect sends the form once as it arrives, not when Back brings it back
- `draft:` Keeps what a person types in the tab's session storage and puts it back after Back or a reload, until the form saves; never a password or a file
- `gap:` (:tight, :related, :heading, :content, :group, :inset, :section, :region) Makes the form a stack with this gap, as on lc_stack; inset on a card by default
- `html:` The form's attributes, as form_with takes them
- `optimistic:` Attributes to set as it submits and put back if it fails, { selector => { attribute => value } }; :scope is the form, nil removes. A second submit waits
- `padding:` (:md, :sm, :lg, :none) With variant: :card, the card's padding, as on lc_card
- `validate:` (false, true, :input) Validates on the server as a person leaves a field they changed (true) or as they type (:input), and updates only that field; the action renders the form again when lc_validating?
- `variant:` (:default, :card) card makes the form the card, so it needs no wrapper element
- `warn_unsaved:` (false, true, HTML) Asks before a person leaves the page with changes the form hasn't saved, or closes the dialog the form is in; a string is the question

Events: `lc-draft:restore`, `lc-optimistic:reverted`, `lc-unsaved:change`, `lc-validate:end`, `lc-validate:start`

## lc_file_drop

Rails:

```ruby
lc_file_drop(name: nil, title:, hint: nil, button: nil, icon: "arrow-up-tray", accept: nil, multiple: false, max_bytes: nil, max_total: nil, max_edge: nil, preview: false, error: nil, disabled: false, input_attributes: {}, **attributes, &block)
```

TypeScript:

`LcFileDrop`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcFileDrop({
  name = undefined,
  title,
  hint = undefined,
  button = undefined,
  icon = "arrow-up-tray",
  accept = undefined,
  multiple = false,
  maxBytes = undefined,
  maxTotal = undefined,
  maxEdge = undefined,
  preview = false,
  error = undefined,
  disabled = false,
  inputAttributes = {},
  ...attributes,
  children,
})
```

- `accept:` The file types it takes
- `button:` A decorative button's text inside the label, which already names the input
- `disabled:` Disables the input
- `error:` Marks the input invalid and shows under the zone
- `hint:` A line under the title
- `icon:` The badge's Heroicon
- `input_attributes:` Attributes for the input name: builds
- `max_bytes:` (HTML) The most one file may weigh, in bytes (10.megabytes); a larger one is refused with a message beside the list
- `max_edge:` (HTML) Shrinks a picked image to this longest side in pixels in the browser, which also leaves out the camera's EXIF (its position and device): JPEG, or PNG for a transparent one. A GIF, an SVG or an image the browser can't open goes as it is
- `max_total:` (HTML) The most the files may weigh together, in bytes; a file that would pass it is refused
- `multiple:` Takes several files
- `name:` Builds the input; a block renders your own instead (form.file_drop passes the form's), which must have class lc-sr-only
- `preview:` Shows a thumbnail of each picked image in the list
- `title:` The zone's heading, which names the input

Events: `lc-file-drop:change`

## Keyboard and ARIA

- `aria-invalid`: With validate:, on a field once it fails, with aria-describedby naming its message
- `role=status`: With validate:, reads out each message a check adds or changes
- `aria-busy`: On the form while an autosubmit: request runs

## Keyboard and ARIA

- `aria-invalid`: On the file input while the field has errors, with aria-describedby naming them
- `role=alert`: Reads out the files the browser refused: too large, too many bytes together, or the wrong type

## Examples

Label and hint:

Rails:

```erb
<%= lc_field label: "Project name", id: "my-field-name", hint: "A short, memorable name.", class: "w-full max-w-sm" do |field| %>
  <%= lc_input name: "project[name]", **field %>
<% end %>
```

TypeScript:

```tsx
<LcField
  label="Project name"
  id="my-field-name"
  hint="A short, memorable name."
  class="w-full max-w-sm"
>
  {(field) => (
    <LcInput name="project[name]" {...field} />
  )}
</LcField>
```
