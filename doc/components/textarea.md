# Textarea

Room for more than one line.

Online: https://ui.lostcoords.com/components/textarea

## lc_textarea

```ruby
lc_textarea(content = nil, name: nil, value: nil, autogrow: false, **attributes, &block)
```

- `autogrow:` Grows with its text
- `name:` The form field's name
- `value:` The text, instead of content or a block

## Examples

Textarea:

```erb
<%= lc_textarea "A place for your notes.", name: "notes", rows: 4, class: "max-w-sm", aria: { label: "Notes" } %>
```
