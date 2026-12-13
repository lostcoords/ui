# Checkbox

Native checkboxes with labels and hints.

Online: https://ui.lostcoords.com/components/checkbox

## lc_checkbox

Rails:

```ruby
lc_checkbox(label, name: nil, value: "1", checked: false, unchecked_value: "0", hint: nil, error: nil, input_attributes: {}, variant: :default, icon: nil, shape: :square, **attributes, &block)
```

TypeScript:

`LcCheckbox`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcCheckbox
  label
  name?
  value="1"
  checked={false}
  uncheckedValue="0"
  hint?
  error?
  inputAttributes={{}}
  variant="default"
  icon?
  shape="square"
  {...attributes}
>
  {children}
</LcCheckbox>
```

- `checked:` Starts checked
- `error:` As hint:, and marks the control invalid
- `hint:` A line under the label that describes the control
- `icon:` The icon of the tile that leads a variant: :tile choice, in the kit or the app (see lc_icon)
- `input_attributes:` Attributes for the <input> beyond its id, aria: and its own (disabled:, required:, form:), which reach it as keywords, such as its data:; class: and the rest place the label
- `name:` The input's name
- `shape:` (:square, :round) round is a 22px circle, for rows you include or select
- `unchecked_value:` Submitted while unchecked, as Rails' check_box does; nil omits it
- `value:` The input's value
- `variant:` (:default, :card, :tile, :chip) card draws the whole label as a selectable tile, for plan or theme pickers; a block adds content under the label; tile draws it as a card with no drawn box, its selection shown by the border and fill; chip draws it as a pill with only the label, filled when chosen, for a filter or a set of tags

## Examples

Checkboxes:

Rails:

```erb
<%= lc_stack gap: :related do %>
  <%= lc_checkbox "Email me about comments", name: "notify[comments]", checked: true %>
  <%= lc_checkbox "Weekly digest", name: "notify[digest]", hint: "A summary every Monday." %>
  <%= lc_checkbox "Product news", name: "notify[news]", disabled: true %>
  <%= lc_checkbox "Ada splits this bill", name: "split[ada]", shape: :round, checked: true %>
  <%= lc_checkbox "Grace splits this bill", name: "split[grace]", shape: :round %>
<% end %>
```

TypeScript:

```tsx
<LcStack gap="related">
  <LcCheckbox label="Email me about comments" name="notify[comments]" checked />
  <LcCheckbox label="Weekly digest" name="notify[digest]" hint="A summary every Monday." />
  <LcCheckbox label="Product news" name="notify[news]" disabled />
  <LcCheckbox label="Ada splits this bill" name="split[ada]" shape="round" checked />
  <LcCheckbox label="Grace splits this bill" name="split[grace]" shape="round" />
</LcStack>
```
