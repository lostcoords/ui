# Toggle group

Mutually exclusive choices with keyboard navigation and form values.

Online: https://ui.lostcoords.com/components/toggle_group

## lc_toggle_group

Rails:

```ruby
lc_toggle_group(label:, name: nil, selection: :kit, value: nil, as: :div, variant: :segmented, size: :md, layout: :inline, columns: nil, scroll: false, **attributes, &block)
```

TypeScript:

`LcToggleGroup`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcToggleGroup({
  label,
  name = undefined,
  selection = "kit",
  value = undefined,
  as = "div",
  variant = "segmented",
  size = "md",
  layout = "inline",
  columns = undefined,
  scroll = false,
  ...attributes,
  children,
})
```

- `as:` (:div, :nav) :nav makes its items links, the current one marked with aria-current
- `columns:` (2, 3, 4, 5, 6) With layout: :grid, the items in a row, 2 to 6
- `label:` Names the group
- `layout:` (:inline, :stacked, :adaptive, :grid) Shapes a segmented track: stacked puts each icon over its label, adaptive fills the width and stacks only while the group is narrow, grid fills the width in rows of columns: items whose labels may wrap
- `name:` Makes its items native radios inside labels, which bring their own arrows, form value and reset
- `scroll:` (false, true, :narrow) true keeps one row that scrolls sideways, its edges fading; pills also take :narrow, which scrolls only while the nearest container is narrow (a container query, so an ancestor must be a container, such as @container)
- `selection:` (:kit, :app) kit has the group keep its own choice (arrows, a click, Space on the checked one); app leaves it to your controller: the items are buttons carrying aria-checked as rendered, which your controller moves, with no lc-selection on the group
- `size:` (:md, :sm, :lg) Sizes pills
- `value:` The selected item's value; a button group without one starts with nothing selected
- `variant:` (:segmented, :pills) segmented is one track with a sliding selection; pills lays the items out as chips

## lc_toggle_group_item

Rails:

```ruby
lc_toggle_group_item(label = nil, value: nil, selected: nil, checked: nil, href: nil, current: nil, icon: nil, icon_only: false, input_attributes: {}, **attributes, &block)
```

TypeScript:

`LcToggleGroupItem`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcToggleGroupItem({
  label,
  value = undefined,
  selected = undefined,
  checked = undefined,
  href = undefined,
  current = undefined,
  icon = undefined,
  iconOnly = false,
  inputAttributes = {},
  ...attributes,
  children,
})
```

- `checked:` (true, false) In a named group: starts checked; by default it is checked when its value is the group's
- `current:` (true, false, :page) In a nav group: as on lc_toggle
- `href:` In a nav group: where it links
- `icon:` As on lc_toggle
- `icon_only:` As on lc_toggle
- `input_attributes:` In a named group: attributes for the radio
- `selected:` (true, false) In a button group: starts selected; by default it is selected when its value is the group's
- `value:` In a named or button group: its value; the label by default

## Keyboard and ARIA

Pattern: [Radio group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/)
- `ArrowLeft` `ArrowRight` `ArrowUp` `ArrowDown`: Chooses the previous or next item; past either end it wraps round
- `role=radiogroup`: The group, named by label:; with as: :nav, a <nav> of links instead
- `role=radio`: Each item, aria-checked on the one chosen, which alone is in the Tab order; with name:, native radios

## Examples

Mutually exclusive choices:

Rails:

```erb
<%= lc_toggle_group label: "View", value: "month" do %>
  <%= lc_toggle_group_item "Week", value: "week" %>
  <%= lc_toggle_group_item "Month", value: "month", selected: true %>
  <%= lc_toggle_group_item "Year", value: "year" %>
<% end %>
```

TypeScript:

```tsx
<LcToggleGroup label="View" value="month">
  <LcToggleGroupItem label="Week" value="week" />
  <LcToggleGroupItem label="Month" value="month" selected />
  <LcToggleGroupItem label="Year" value="year" />
</LcToggleGroup>
```
