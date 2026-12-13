# Textarea

Room for more than one line.

Online: https://ui.lostcoords.com/components/textarea

## lc_textarea

Rails:

```ruby
lc_textarea(content = nil, name: nil, value: nil, autogrow: false, focus_on_load: nil, char_count: false, **attributes, &block)
```

TypeScript:

`LcTextarea`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcTextarea({
  children,
  name = undefined,
  value = undefined,
  autogrow = false,
  focusOnLoad = undefined,
  charCount = false,
  ...attributes,
})
```

- `autogrow:` Grows with its text
- `char_count:` Shows how many characters it holds under the field, out of its maxlength: when it has one, and describes the field to a screen reader as it takes focus. The counter's span takes class: and the rest in place of the textarea
- `focus_on_load:` (true, :initial) As on lc_input
- `name:` The form field's name
- `value:` The text, instead of content or a block

## Keyboard and ARIA

- `aria-describedby`: With char_count:, names the counter under the field, read as the field takes focus

## Examples

Textarea:

Rails:

```erb
<%= lc_textarea "A place for your notes.", name: "notes", rows: 4, class: "max-w-sm", aria: { label: "Notes" } %>
```

TypeScript:

```tsx
<LcTextarea name="notes" rows={4} class="max-w-sm" aria-label="Notes">
  A place for your notes.
</LcTextarea>
```

A character count:

Rails:

```erb
<%= lc_field label: "Bio", id: "my-textarea-bio", hint: "Shown on your profile." do |field| %>
  <%= lc_textarea "Tea, books and quiet cafes.", name: "bio", rows: 3, maxlength: 120, char_count: true, class: "max-w-sm", **field %>
<% end %>
```

TypeScript:

```tsx
<LcField label="Bio" id="my-textarea-bio" hint="Shown on your profile.">
  {(field) => (
    <>
      <LcTextarea name="bio" rows={3} maxlength={120} charCount class="max-w-sm" {...field}>
        Tea, books and quiet cafes.
      </LcTextarea>
    </>
  )}
</LcField>
```
