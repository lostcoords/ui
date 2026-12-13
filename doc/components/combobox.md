# Combobox

A field that suggests options as you type, from a list or from your server.

Online: https://ui.lostcoords.com/components/combobox

## lc_combobox

Rails:

```ruby
lc_combobox(id:, name: nil, label: nil, choices: nil, src: nil, param: "q", value: nil, placeholder: nil, free_text: false, multiple: false, empty: "No matches", icon: nil, size: :md, input_attributes: {}, **attributes)
```

TypeScript:

`LcCombobox`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcCombobox id name? label? choices? src? param="q" value? placeholder? freeText={false} multiple={false} empty="No matches" icon? size="md" inputAttributes={{}} {...attributes} />
```

- `choices:` Options filtered in the browser: strings, [label, value], or [label, value, { detail:, keywords:, leading:, data: }], where data: and other attributes reach the option. Without JavaScript they are a native select
- `empty:` The note when nothing matches; %{query} stands for the text
- `free_text:` Keeps text that matches no option, and sends it as the value
- `icon:` A leading Heroicon
- `id:` The text field's id; its listbox, panel and results take it as their prefix
- `input_attributes:` Attributes for the text field beyond its aria: and its own (required:, disabled:, autofocus:), which reach it as keywords, such as its data:; class: and the rest place the root
- `label:` Names the field and its options; inside lc_field, with the field's id, the field's label does
- `multiple:` Chooses several, shown as chips that each remove
- `name:` The form field's name, which the chosen option's value is sent under; multiple: adds []
- `param:` The text's query parameter
- `placeholder:` The field's placeholder
- `size:` (:sm, :md, :lg) The field's height
- `src:` The URL the field loads its options from as the person types, with the text in param:, answered with lc_combobox_results
- `value:` The chosen value, or a list with multiple:. With src: the field can't look up its label: pass [label, value], or a list of them

Events: `lc-combobox:change`

## lc_combobox_option

Rails:

```ruby
lc_combobox_option(label, value = label, detail: nil, keywords: nil, leading: nil, selected: false, **attributes)
```

TypeScript:

`LcComboboxOption`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcComboboxOption label value detail? keywords? leading? selected={false} {...attributes} />
```

- `detail:` A line under the label
- `keywords:` Words the browser filter matches without showing them
- `leading:` Content before the label, such as an avatar, hidden from assistive technology so the label stays the name
- `selected:` Marks it chosen (aria-selected); lc_combobox marks the options its value names itself

## lc_combobox_results

Rails:

```ruby
lc_combobox_results(id: nil, **attributes, &block)
```

TypeScript:

`LcComboboxResults`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcComboboxResults id? {...attributes}>{children}</LcComboboxResults>
```

- `id:` The combobox's id; by default the frame the request names in its Turbo-Frame header

## Keyboard and ARIA

Pattern: [Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)
- `ArrowDown`: Opens the list, or marks the next option
- `ArrowUp`: Opens the list, or marks the previous option
- `Home` `End`: Marks the first or the last option while the list is open
- `Enter`: Chooses the marked option
- `Escape`: Closes the list; with the list closed, clears the field
- `Tab`: Closes the list without choosing and moves on
- `Backspace`: In an empty field of a multiple: combobox, removes the last chosen value
- `role=combobox`: The text field, with aria-autocomplete=list, aria-expanded while the list is open and aria-controls naming it
- `aria-activedescendant`: On the field, the marked option: focus stays in the field while the arrows move
- `role=listbox`: The list of options, aria-busy while results load from src:
- `role=option`: Each option, aria-selected while it is chosen
- `role=status`: Reads out how many options match

## Examples

Who paid:

Rails:

```erb
<%# Choices are filtered in the browser; without JavaScript they are a native select. A choice's lc-combobox:change carries its option's own data-* as data, such as data-email, to fill another field with. %>
<%= lc_field label: "Paid by", id: "my-combobox-payer", class: "w-72" do |field| %>
  <%= lc_combobox name: "expense[payer_id]", value: 2, placeholder: "Who paid?", **field,
        choices: [
          [ "Alex Lee", 1, { detail: "alex@example.com", data: { email: "alex@example.com" }, leading: lc_avatar("Alex Lee", size: :xs) } ],
          [ "Sam Kim", 2, { detail: "sam@example.com", data: { email: "sam@example.com" }, leading: lc_avatar("Sam Kim", size: :xs) } ],
          [ "Yuki Tanaka", 3, { detail: "yuki@example.com", data: { email: "yuki@example.com" }, keywords: "田中 ゆき", leading: lc_avatar("Yuki Tanaka", size: :xs) } ],
          [ "María García", 4, { detail: "maria@example.com", data: { email: "maria@example.com" }, keywords: "maria", leading: lc_avatar("María García", size: :xs) } ]
        ] %>
<% end %>
```

TypeScript:

```tsx
<LcField label="Paid by" id="my-combobox-payer" class="w-72">
  {(field) => (
    <LcCombobox
  name="expense[payer_id]"
  value={2}
  placeholder="Who paid?"
  {...field}
  choices={[["Alex Lee", 1, { detail: "alex@example.com", data: { email: "alex@example.com" }, leading: <LcAvatar name="Alex Lee" size="xs" /> }], ["Sam Kim", 2, { detail: "sam@example.com", data: { email: "sam@example.com" }, leading: <LcAvatar name="Sam Kim" size="xs" /> }], ["Yuki Tanaka", 3, { detail: "yuki@example.com", data: { email: "yuki@example.com" }, keywords: "田中 ゆき", leading: <LcAvatar name="Yuki Tanaka" size="xs" /> }], ["María García", 4, { detail: "maria@example.com", data: { email: "maria@example.com" }, keywords: "maria", leading: <LcAvatar name="María García" size="xs" /> }]]}
/>
  )}
</LcField>
```
