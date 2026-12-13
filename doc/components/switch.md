# Switch

An on or off setting that submits like a checkbox.

Online: https://ui.lostcoords.com/components/switch

## lc_switch

Rails:

```ruby
lc_switch(label, name: nil, value: "1", checked: false, unchecked_value: "0", hint: nil, error: nil, input_attributes: {}, bare: false, **attributes)
```

TypeScript:

`LcSwitch`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcSwitch({
  label,
  name = undefined,
  value = "1",
  checked = false,
  uncheckedValue = "0",
  hint = undefined,
  error = undefined,
  inputAttributes = {},
  bare = false,
  ...attributes,
})
```

- `bare:` Renders only the <input role="switch">, for a row that is already the label, such as lc_list_row as: :label; label is nil, and class: and the rest land on the input, which the row's text names. No hint: or error:
- `checked:` Starts checked
- `error:` As hint:, and marks the control invalid
- `hint:` A line under the label that describes the control
- `input_attributes:` Attributes for the <input> beyond its id, aria: and its own (disabled:, required:, form:), which reach it as keywords, such as its data:; class: and the rest place the label
- `name:` The input's name
- `unchecked_value:` Submitted while unchecked, as Rails' check_box does; nil omits it
- `value:` The input's value

## Examples

Switches:

Rails:

```erb
<%= lc_stack gap: :related do %>
  <%= lc_switch "Public project", name: "project[public]", checked: true %>
  <%= lc_switch "Allow comments", name: "project[comments]", hint: "Members can comment on pages." %>
<% end %>
```

TypeScript:

```tsx
<LcStack gap="related">
  <LcSwitch label="Public project" name="project[public]" checked />
  <LcSwitch label="Allow comments" name="project[comments]" hint="Members can comment on pages." />
</LcStack>
```
