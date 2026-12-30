# Reorder

A list put in order by dragging a row's handle or the whole row, or from the keyboard, sent as the form's hidden fields.

Online: https://ui.lostcoords.com/components/reorder

## lc_reorder

Rails:

```ruby
lc_reorder(id:, label:, name: nil, submit: false, url: nil, method: :patch, form_attributes: {}, variant: :grouped, drag: :handle, orientation: :vertical, **attributes, &block)
```

TypeScript:

`LcReorder`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcReorder
  id
  label
  name?
  submit={false}
  url?
  method="patch"
  formAttributes={{}}
  variant="grouped"
  drag="handle"
  orientation="vertical"
  {...attributes}
>
  {children}
  <LcReorder.Item />
  <LcReorder.Handle />
</LcReorder>
```

- `drag:` (:handle, :row) handle: only a row's handle drags it. row: the whole row drags, the handle staying for the keyboard and screen readers: a mouse or pen drags after moving a few pixels, a finger after a long press (the page still scrolls under it), and a link, button or field in the row works as itself
- `form_attributes:` (only `lc_reorder`) With url:, attributes for the form the order is sent from, such as data: { turbo_frame: "_top" }
- `id:` The id the instructions' id starts from
- `label:` Names the list
- `method:` (:patch, :post, :put) The HTTP method url: sends the order with
- `name:` Each item's hidden field, such as "member_ids[]": the form around the list sends the values in their new order
- `orientation:` (:vertical, :horizontal) Rows down the page, or items along a line that wraps, such as chips (the left and right arrows move them)
- `submit:` Submits the form around the list after each move, through Turbo, so the new order saves as it is made
- `url:` Sends the order here after each move, from a form of the list's own, so the list needs no form around it and its rows can hold forms of their own; needs name:
- `variant:` (:grouped, :plain; only `lc_reorder`) plain draws no list group and wraps no row in a padded list row: the list is the items you give it, and class: on an item styles its row

Rails:

Parts:

- `list.item(title, value:, draggable: true, subtitle: nil, icon: nil, **attributes, &block)`: `draggable:` (true, false; only `item`) false makes an item that can't be dragged or picked up for now: it stays in the list and its field is sent, and the others can move past it. It renders data-fixed and its handle hidden; your script removes data-fixed to let it move (a language switched on) and sets it to stop it again; `icon:` (only `item`) As on lc_list_row; `subtitle:` (only `item`) As on lc_list_row; `value:` (only `item`) The item's hidden field's value, such as its record's id
- `list.handle(**attributes)`

TypeScript:

Parts:

- `<LcReorder.Item title value draggable subtitle? icon? {...attributes}> {children} </LcReorder.Item>`: `draggable:` (true, false; only `item`) false makes an item that can't be dragged or picked up for now: it stays in the list and its field is sent, and the others can move past it. It renders data-fixed and its handle hidden; your script removes data-fixed to let it move (a language switched on) and sets it to stop it again; `icon:` (only `item`) As on lc_list_row; `subtitle:` (only `item`) As on lc_list_row; `value:` (only `item`) The item's hidden field's value, such as its record's id
- `<LcReorder.Handle {...attributes} />`

Events: `lc-reorder:change`

## Keyboard and ARIA

- `ArrowUp` `ArrowDown`: Moves to the previous or next handle; with a row picked up, moves the row up or down
- `ArrowLeft` `ArrowRight`: With orientation: :horizontal, the same along the line, flipped in right-to-left text
- `Space` `Enter`: On a handle, picks its row up; with a row picked up, drops it where it is
- `Home` `End`: With a row picked up, moves it to the top or the bottom
- `Escape`: Puts a picked-up row back where it was
- `role=list`: The list, named by label:
- `aria-describedby`: On each handle, the instructions, read as it takes focus; the handles are one Tab stop
- `role=status`: Reads out each pick-up, move and drop

## Examples

Drag a handle, or move from the keyboard:

Rails:

```erb
<%= lc_reorder id: "my-reorder-members", label: "Members", name: "member_ids[]", class: "w-full max-w-md" do |list| %>
  <% [ [ 1, "Aiko Tanaka", "Owner" ], [ 2, "Ben Ortiz", "Editor" ], [ 3, "Chiara Rossi", "Editor" ], [ 4, "Dmitri Volkov", "Viewer" ] ].each do |id, name, role| %>
    <%= list.item name, value: id, subtitle: role, icon: lc_avatar(name, size: :sm) %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcReorder id="my-reorder-members" label="Members" name="member_ids[]" class="w-full max-w-md">
  {[
    [1, "Aiko Tanaka", "Owner"],
    [2, "Ben Ortiz", "Editor"],
    [3, "Chiara Rossi", "Editor"],
    [4, "Dmitri Volkov", "Viewer"]
  ].map(([id, name, role]) => (
    <LcReorder.Item title={name} value={id} subtitle={role} icon={<LcAvatar name={name} size="sm" />} />
  ))}
</LcReorder>
```
