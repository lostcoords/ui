# Button

Actions, links and forms.

Online: https://ui.lostcoords.com/components/button

## lc_button

Rails:

```ruby
lc_button(content = nil, variant: :primary, tone: :default, size: :md, layout: :inline, elevated: false, block: false, icon: nil, icon_position: :start, busy: false, available_at: nil, waiting_label: nil, **attributes, &content_block)
```

TypeScript:

`LcButton`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcButton({
  children,
  variant = "primary",
  tone = "default",
  size = "md",
  layout = "inline",
  elevated = false,
  block = false,
  icon = undefined,
  iconPosition = "start",
  busy = false,
  availableAt = undefined,
  waitingLabel = undefined,
  ...attributes,
})
```

- `available_at:` (only `lc_button`, `lc_button_to`) The moment it can be pressed, a Time from your server, so a reload keeps the wait: until then it is aria-disabled and counts down, and once it can be pressed a screen reader hears so
- `block:` Fills the width of its row
- `busy:` (only `lc_button`) Disables it and marks it busy (aria-busy): it keeps its look, and a spinner turns over its content, as on the submit button of a form that is sending
- `elevated:` Lifts it with a shadow over a map or a photo, a ghost or outline button also taking the page's fill so what is behind doesn't show through
- `icon:` A Heroicon name beside the content
- `icon_position:` (:start, :end) Which side of the content the icon sits on
- `layout:` (:inline, :stacked, :adaptive) stacked puts the icon over a small label, for a toolbar of actions that must fit a phone; adaptive does so only while the nearest container is narrow (a container query, so one of your containers must be an ancestor)
- `size:` (:sm, :md, :lg) Height and padding
- `tone:` (:default, :destructive) A colour role that keeps the variant's emphasis, so a destructive action can stay quiet
- `variant:` (:primary, :secondary, :outline, :ghost, :glass, :inset) How much it stands out
- `waiting_label:` (only `lc_button`, `lc_button_to`) What it says while it waits, %{seconds} standing for the seconds left and %{time} for them as m:ss (1:30); "<content> in %{seconds} s" by default, and "<content> in %{time}" for a wait of a minute or more

## lc_button_link_to

Rails:

```ruby
lc_button_link_to(content = nil, url = nil, variant: :primary, tone: :default, size: :md, layout: :inline, elevated: false, block: false, icon: nil, icon_position: :start, **attributes, &content_block)
```

TypeScript:

`LcButtonLinkTo`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcButtonLinkTo({
  children,
  url,
  variant = "primary",
  tone = "default",
  size = "md",
  layout = "inline",
  elevated = false,
  block = false,
  icon = undefined,
  iconPosition = "start",
  ...attributes,
})
```

- As above: `block:`, `elevated:`, `icon:`, `icon_position:`, `layout:`, `size:`, `tone:`, `variant:`

## lc_button_to

Rails:

```ruby
lc_button_to(content = nil, url = nil, variant: :primary, tone: :default, size: :md, layout: :inline, elevated: false, block: false, icon: nil, icon_position: :start, form_attributes: {}, available_at: nil, waiting_label: nil, **attributes, &content_block)
```

TypeScript:

`LcButtonTo`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcButtonTo({
  children,
  url,
  variant = "primary",
  tone = "default",
  size = "md",
  layout = "inline",
  elevated = false,
  block = false,
  icon = undefined,
  iconPosition = "start",
  formAttributes = {},
  availableAt = undefined,
  waitingLabel = undefined,
  ...attributes,
})
```

- `form_attributes:` (only `lc_button_to`) Attributes for button_to's form, which the kit gives display: contents
- As above: `available_at:`, `block:`, `elevated:`, `icon:`, `icon_position:`, `layout:`, `size:`, `tone:`, `variant:`, `waiting_label:`

## lc_icon_button

Rails:

```ruby
lc_icon_button(label, icon: nil, size: :md, icon_size: nil, shape: :round, variant: :ghost, tone: :default, elevated: false, tooltip: nil, button_attributes: {}, count: nil, count_label: nil, **attributes, &content)
```

TypeScript:

`LcIconButton`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcIconButton({
  label,
  icon = undefined,
  size = "md",
  iconSize = undefined,
  shape = "round",
  variant = "ghost",
  tone = "default",
  elevated = false,
  tooltip = undefined,
  buttonAttributes = {},
  count = undefined,
  countLabel = undefined,
  ...attributes,
  children,
})
```

- `button_attributes:` Attributes for the button itself (the link of lc_icon_button_link_to), such as its id:, aria:, data: or disabled:; they join the rest without tooltip:, when the button is the outer element
- `count:` (HTML) A number in a badge on its corner, such as the filters that are on or the requests waiting; 0 shows none, and past 99 it reads 99+
- `count_label:` What a screen reader hears for the count, which describes the button, %{count} standing for it; the number by default
- `elevated:` As on lc_button, a shadow and the page's fill for a ghost or outline one, for a control over a map or a photo
- `icon:` A Heroicon name; a block renders other content instead, such as an avatar
- `icon_size:` (:sm, :md, :lg) The icon's size; size: by default
- `shape:` (:round, :square) Its corners: round is a circle, square the kit's radius
- `size:` (:sm, :md, :lg) The button's size
- `tone:` (:default, :destructive) As on lc_button
- `tooltip:` true shows the label on hover and keyboard focus; text shows that text and describes the button with it. The lc-tooltip span around the button is then its outer element, which class: and the other attributes land on
- `variant:` (:primary, :secondary, :outline, :ghost, :glass, :inset) As on lc_button

## lc_icon_button_link_to

Rails:

```ruby
lc_icon_button_link_to(label, url, icon: nil, size: :md, icon_size: nil, shape: :round, variant: :ghost, tone: :default, elevated: false, tooltip: nil, button_attributes: {}, count: nil, count_label: nil, **attributes, &content)
```

TypeScript:

`LcIconButtonLinkTo`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcIconButtonLinkTo({
  label,
  url,
  icon = undefined,
  size = "md",
  iconSize = undefined,
  shape = "round",
  variant = "ghost",
  tone = "default",
  elevated = false,
  tooltip = undefined,
  buttonAttributes = {},
  count = undefined,
  countLabel = undefined,
  ...attributes,
  children,
})
```

- As above: `button_attributes:`, `count:`, `count_label:`, `elevated:`, `icon:`, `icon_size:`, `shape:`, `size:`, `tone:`, `tooltip:`, `variant:`

## lc_icon_button_to

Rails:

```ruby
lc_icon_button_to(label, url, icon: nil, size: :md, icon_size: nil, shape: :round, variant: :ghost, tone: :default, elevated: false, tooltip: nil, button_attributes: {}, form_attributes: {}, count: nil, count_label: nil, **attributes, &content)
```

TypeScript:

`LcIconButtonTo`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcIconButtonTo({
  label,
  url,
  icon = undefined,
  size = "md",
  iconSize = undefined,
  shape = "round",
  variant = "ghost",
  tone = "default",
  elevated = false,
  tooltip = undefined,
  buttonAttributes = {},
  formAttributes = {},
  count = undefined,
  countLabel = undefined,
  ...attributes,
  children,
})
```

- `form_attributes:` (only `lc_icon_button_to`) Attributes for button_to's form
- As above: `button_attributes:`, `count:`, `count_label:`, `elevated:`, `icon:`, `icon_size:`, `shape:`, `size:`, `tone:`, `tooltip:`, `variant:`

## lc_icon

Rails:

```ruby
lc_icon(name, variant: :outline, label: nil, **attributes)
```

TypeScript:

`LcIcon`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcIcon({ name, variant = "outline", label = undefined, ...attributes })
```

- `label:` Names it, so it is an image a screen reader announces; without one it is decoration
- `variant:` (:outline, :solid, :mini, :micro) The Heroicons set: outline 24px, solid 24px, mini 20px, micro 16px

## lc_select_trigger

Rails:

```ruby
lc_select_trigger(value = nil, label: nil, popup:, variant: :filled, size: :md, text: :label, block: false, icon: nil, required: false, selected: false, **attributes, &content)
```

TypeScript:

`LcSelectTrigger`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcSelectTrigger({
  value,
  label = undefined,
  popup,
  variant = "filled",
  size = "md",
  text = "label",
  block = false,
  icon = undefined,
  required = false,
  selected = false,
  ...attributes,
  children,
})
```

- `icon:` A leading Heroicon
- `label:` What the value is ("Currency"), so the name reads "Currency: EUR"; inside lc_field the field's label names it instead
- `popup:` (:menu, :dialog) What opens: menu for a short list that applies at once (aria-expanded), dialog for a long or searchable one
- `required:` Set by a required lc_field's **field, which gives it aria-required: a button takes no required attribute
- `selected:` Marks a filter whose value is chosen, not its rest state (data-selected): a button takes no aria-selected, so the value itself says it
- `size:` (:sm, :md, :lg) Height and padding
- `text:` (:label, :subheading) label is its own small type; subheading sets the value at the subheading size, for a trigger that is also the title of the sheet or page it sits in
- `variant:` (:filled, :field, :ghost) filled is the picker pill, for a toolbar, header or sheet; field reads as a form field; ghost has no fill until hovered or open, for a title or nav label
- As above: `block:`

## lc_split_button

Rails:

```ruby
lc_split_button(label, id:, align: :end, panel_attributes: {}, href: nil, menu_label: "Actions", variant: :primary, tone: :default, size: :md, layout: :inline, elevated: false, block: false, icon: nil, icon_position: :start, action_attributes: {}, toggle_attributes: {}, **attributes, &items)
```

- `action_attributes:` Attributes for the action
- `align:` (:end, :start, :center) How the panel lines up along its trigger's edge; start and end follow the writing direction
- `block:` As on lc_button
- `elevated:` As on lc_button
- `href:` Makes the action a link
- `icon:` As on lc_button
- `icon_position:` (:start, :end) As on lc_button
- `id:` The panel's id
- `layout:` (:inline, :stacked, :adaptive) As on lc_button
- `menu_label:` Names the toggle and its menu
- `panel_attributes:` Attributes for the panel, such as its width. class: and the rest land on the outer element: the host around the trigger and the panel, or the panel itself with trigger: false
- `size:` (:sm, :md, :lg) As on lc_button
- `toggle_attributes:` Attributes for the toggle
- `variant:` (:primary, :secondary, :outline, :ghost, :glass, :inset) As on lc_button
- As above: `tone:`

## Keyboard and ARIA

- `aria-busy`: With busy: true, on the disabled button
- `aria-disabled`: With available_at:, while it counts down: it keeps focus, and a press does nothing
- `role=status`: With available_at:, says once the button can be pressed

## Keyboard and ARIA

- `aria-describedby`: With count:, names the badge, so a screen reader says the count after the button's name

## Examples

Default:

Rails:

```erb
<%= lc_button "Create project" %>
```

TypeScript:

```tsx
<LcButton>Create project</LcButton>
```
