# Native select

Native options with consistent sizing.

Online: https://ui.lostcoords.com/components/select

## lc_select

Rails:

```ruby
lc_select(choices = nil, name: nil, value: nil, prompt: nil, include_blank: false, size: :md, input_attributes: {}, **attributes, &block)
```

TypeScript:

`LcSelect`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcSelect({
  choices,
  name = undefined,
  value = undefined,
  prompt = undefined,
  includeBlank = false,
  size = "md",
  inputAttributes = {},
  ...attributes,
  children,
})
```

- `include_blank:` true adds an empty first option; a string names it
- `input_attributes:` Attributes for the <select> beyond its id, aria: and its own (multiple:, disabled:, required:), which reach it as keywords, such as its data: or the rows of a list (size:); class: and the rest place the span
- `name:` The form field's name
- `prompt:` A first option with no value, such as "Choose a plan"
- `size:` (:sm, :md, :lg) The control's height
- `value:` The chosen value, among choices

## Examples

Native select:

Rails:

```erb
<%= lc_select [["Design", "design"], ["Engineering", "engineering"]], name: "team", value: "design", class: "max-w-sm", aria: { label: "Team" } %>
```

TypeScript:

```tsx
<LcSelect
  choices={[["Design", "design"], ["Engineering", "engineering"]]}
  name="team"
  value="design"
  class="max-w-sm"
  aria-label="Team"
/>
```
