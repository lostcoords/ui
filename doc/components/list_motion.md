# List motion

Rows that open, light, roll and close as a page refresh adds, changes and drops them.

Online: https://ui.lostcoords.com/components/list_motion

## lc_list_motion

Rails:

```ruby
lc_list_motion(as: :ul, item: nil, **attributes, &block)
```

TypeScript:

`LcListMotion`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcListMotion as="ul" item? {...attributes}>{children}</LcListMotion>
```

- `as:` The element
- `item:` A CSS selector for the rows that close when a refresh drops them, where they are not the list's own children ("li:has(> h3), h3 + ul > li")

## Keyboard and ARIA

- `inert`: A row that is closing is inert, so focus and the pointer pass it by; one that comes back loses it
- `aria-hidden`: The old value of a figure that is rolling to a new one, until the roll has played

## Examples

Rows a refresh changes:

Rails:

```erb
<%# The list opts in; the server marks a row (data-lc-motion="added" for a new one, "saved" for one just edited) and a figure (data-lc-roll). For a local removal on either host, set inert and data-lc-leaving="local", then remove the row when its animations finish if it is still inert. Undo clears both marks. See the split editor under List group. A refresh that drops a row closes it, and a row needs an id for that. %>
<%= lc_list_motion id: "my-list_motion-list", class: "w-full" do %>
  <% [ [ "coffee", "Coffee", 480 ], [ "train", "Train to Kyoto", 2640 ], [ "lunch", "Lunch", 1180 ] ].each do |slug, name, price| %>
    <li id="my-list_motion-<%= slug %>" class="flex items-center justify-between gap-related border-b border-border py-related">
      <%= lc_text name %>
      <%= lc_text "¥#{price}", data: { lc_roll: "" } %>
    </li>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcListMotion id="my-list_motion-list" class="w-full">
  {[
    ["coffee", "Coffee", 480],
    ["train", "Train to Kyoto", 2640],
    ["lunch", "Lunch", 1180]
  ].map(([slug, name, price]) => (
    <li
      id={`my-list_motion-${slug}`}
      class="flex items-center justify-between gap-related border-b border-border py-related"
    >
      <LcText>{name}</LcText>
      <LcText data-lc-roll="">{`¥${price}`}</LcText>
    </li>
  ))}
</LcListMotion>
```
