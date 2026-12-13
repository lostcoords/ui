# Tag input

Tags as chips in a field, each submitted as its own value.

Online: https://ui.lostcoords.com/components/tag_input

## lc_tag_input

Rails:

```ruby
lc_tag_input(name:, value: [], suggestions: nil, max: nil, input_attributes: {}, **attributes)
```

TypeScript:

`LcTagInput`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcTagInput({
  name,
  value = [],
  suggestions = undefined,
  max = undefined,
  inputAttributes = {},
  ...attributes,
})
```

- `input_attributes:` Attributes for the text field beyond its id, aria: and its own (placeholder:, disabled:), which reach it as keywords, such as its data:; class: and the rest place the box that holds the tags and the field
- `max:` (HTML) The most tags it takes; nil for no limit
- `name:` The name every tag submits under, with [] added: "place[tags]" submits place[tags][] once per tag
- `suggestions:` Tags offered as the person types, from a native <datalist>
- `value:` The tags it starts with

## Keyboard and ARIA

- `Enter`: Adds what was typed as a tag, as a comma does
- `Backspace`: In an empty field, removes the last tag
- `<ul>`: The tags, each with a button named for the tag it removes
- `role=status`: Reads out each tag added or removed

## Examples

Tags with suggestions:

Rails:

```erb
<%= lc_field label: "Tags", id: "my-tag_input-tags", hint: "Enter or a comma adds a tag. Five at most.", class: "w-full max-w-80" do |field| %>
  <%= lc_tag_input name: "place[tags]", value: %w[Wi-Fi Quiet], suggestions: [ "Power outlets", "Terrace", "Open late", "Quiet", "Wi-Fi" ], max: 5, placeholder: "Add a tag", **field %>
<% end %>
```

TypeScript:

```tsx
<LcField
  label="Tags"
  id="my-tag_input-tags"
  hint="Enter or a comma adds a tag. Five at most."
  class="w-full max-w-80"
>
  {(field) => (
    <LcTagInput
  name="place[tags]"
  value={["Wi-Fi", "Quiet"]}
  suggestions={["Power outlets", "Terrace", "Open late", "Quiet", "Wi-Fi"]}
  max={5}
  placeholder="Add a tag"
  {...field}
/>
  )}
</LcField>
```
