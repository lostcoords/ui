# Emoji picker

Search, categories and skin tones.

Online: https://ui.lostcoords.com/components/emoji

## lc_emoji_picker

Rails:

```ruby
lc_emoji_picker(name:, label:, value: nil, quick: [], recent: [], recent_scope: nil, auto_submit: false, size: :md, catalog_url: nil, trigger_attributes: {}, panel_attributes: {}, **attributes)
```

TypeScript:

`LcEmojiPicker`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcEmojiPicker name label value? quick={[]} recent={[]} recentScope? autoSubmit={false} size="md" catalogUrl? triggerAttributes={{}} panelAttributes={{}} {...attributes} />
```

- `auto_submit:` Submits the form on a choice
- `catalog_url:` Your own copy of the catalog; the engine serves one by default
- `label:` Names the group and the panel
- `name:` The form field's name
- `panel_attributes:` Attributes for the panel
- `quick:` A few choices shown as they are, native radios that work without JavaScript
- `recent:` Emoji used lately
- `recent_scope:` Remembers recent emoji in the browser under this name
- `size:` (:md, :lg) lg widens the panel
- `trigger_attributes:` Attributes for the button that opens the panel
- `value:` The chosen emoji; with none, and no quick choices, the field is blank until one is picked

Events: `lc-emoji-picker:change`, `lc-emoji-picker:connect`

## lc_picker_panel

Rails:

```ruby
lc_picker_panel(id:, label:, size: :md, **attributes, &block)
```

TypeScript:

`LcPickerPanel`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcPickerPanel id label size="md" {...attributes}>
  {children}
  <LcPickerPanel.Search />
  <LcPickerPanel.Tabs />
  <LcPickerPanel.Body />
  <LcPickerPanel.Footer />
</LcPickerPanel>
```

- `id:` The dialog's id, which data-lc-dialog-open="<id>" on an element opens it by
- `label:` Names the dialog
- `size:` (:md, :lg) Its width from sm up

Rails:

Parts:

- `panel.search(**attributes, &block)`
- `panel.tabs(**attributes, &block)`
- `panel.body(**attributes, &block)`
- `panel.footer(**attributes, &block)`

TypeScript:

Parts:

- `<LcPickerPanel.Search {...attributes}>{children}</LcPickerPanel.Search>`
- `<LcPickerPanel.Tabs {...attributes}>{children}</LcPickerPanel.Tabs>`
- `<LcPickerPanel.Body {...attributes}>{children}</LcPickerPanel.Body>`
- `<LcPickerPanel.Footer {...attributes}>{children}</LcPickerPanel.Footer>`

## Keyboard and ARIA

Pattern: [Listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)
- `ArrowDown`: In the search field, moves to the first emoji; in the grid, to the emoji below
- `ArrowLeft` `ArrowRight`: Moves to the emoji before or after
- `ArrowUp`: Moves to the emoji above; from the top row, back to the search field
- `Home` `End`: Moves to the first or the last emoji
- `Enter`: In the search field, picks the first match; on an emoji, picks it
- `Escape`: Closes the panel and puts focus back on its trigger
- `aria-haspopup`: dialog, on the trigger, with aria-controls naming the panel; beside quick choices, aria-pressed while the picked emoji is the value
- `role=listbox`: Each section's grid, named by its section
- `role=option`: Each emoji, named by its name, aria-selected on the one chosen; the grid is one Tab stop
- `role=status`: Reads out how many emoji match the search

## Examples

Emoji picker:

Rails:

```erb
<%# The docs are a static export, so they point the picker at an exported copy of the catalog. An app leaves catalog_url: out: the engine serves it. Its code and the catalog wait for the first press. %>
<%= lc_emoji_picker name: "project[emoji]", value: "✨", quick: %w[🥝 🍣 🍜 ☕], label: "Choose an emoji", catalog_url: "/emoji-catalog.html" %>
```

TypeScript:

```tsx
<LcEmojiPicker
  name="project[emoji]"
  value="✨"
  quick={["🥝", "🍣", "🍜", "☕"]}
  label="Choose an emoji"
  catalogUrl="/emoji-catalog.html"
/>
```
