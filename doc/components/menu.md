# Menu

Actions in a floating panel.

Online: https://ui.lostcoords.com/components/menu

## lc_menu

Rails:

```ruby
lc_menu(label: "Actions", id:, align: :end, panel_attributes: {}, side: :bottom, trigger: :button, trigger_variant: nil, trigger_size: :md, icon: "ellipsis-vertical", trigger_attributes: {}, **attributes, &block)
```

TypeScript:

`LcMenu`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcMenu({
  label = "Actions",
  id,
  align = "end",
  panelAttributes = {},
  side = "bottom",
  trigger = "button",
  triggerVariant = undefined,
  triggerSize = "md",
  icon = "ellipsis-vertical",
  triggerAttributes = {},
  ...attributes,
  children,
})
```

- `align:` (:end, :start, :center) How the panel lines up along its trigger's edge; start and end follow the writing direction
- `icon:` The icon trigger's Heroicon
- `id:` The panel's id
- `label:` Names the menu, and is the button trigger's text
- `panel_attributes:` Attributes for the panel, such as its width. class: and the rest land on the outer element: the host around the trigger and the panel, or the panel itself with trigger: false
- `side:` (:bottom, :top) The edge of its trigger it opens from; a panel that doesn't fit flips
- `trigger:` (:button, :icon, false, HTML) button (the label), icon (an icon button named by the label), rendered HTML for the icon button's content, or false for the panel alone, inside an element of yours marked data-lc-menu that also holds its triggers (lc_menu_trigger_attributes); the kit runs the panel from that mark
- `trigger_attributes:` Attributes for the default trigger
- `trigger_size:` (:sm, :md, :lg) The trigger's size
- `trigger_variant:` (:primary, :secondary, :outline, :ghost, :glass, :inset) The trigger's lc_button variant. Without one the button trigger is secondary and the icon trigger is quiet, a ghost whose icon grows when it is hovered, focused or open; with one the icon trigger takes that variant's fill

Events: `lc-menu:before-open`, `lc-menu:check`, `lc-menu:choose`, `lc-menu:close`, `lc-menu:open`

## lc_menu_option

Rails:

```ruby
lc_menu_option(label = nil, href: nil, tone: :default, current: false, icon: nil, leading: nil, hint: nil, shortcut: nil, method: nil, params: {}, form_attributes: {}, **attributes, &block)
```

TypeScript:

`LcMenuOption`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcMenuOption({
  label,
  href = undefined,
  tone = "default",
  current = false,
  icon = undefined,
  leading = undefined,
  hint = undefined,
  shortcut = undefined,
  method = undefined,
  params = {},
  formAttributes = {},
  ...attributes,
  children,
})
```

- `current:` (only `lc_menu_option`) Marks a link to the page the reader is on (aria-current="page"), in the primary colour
- `form_attributes:` (only `lc_menu_option`, `lc_menu_radio`) Attributes for button_to's form
- `hint:` A second line
- `href:` (only `lc_menu_option`, `lc_menu_radio`) Makes it a link, or with method: a form's button
- `icon:` A leading Heroicon
- `leading:` Other leading content, such as an avatar, hidden from assistive technology so the label stays the name
- `method:` (only `lc_menu_option`, `lc_menu_radio`) Submits with this HTTP method, as button_to does
- `params:` (only `lc_menu_option`, `lc_menu_radio`) button_to's params
- `shortcut:` (only `lc_menu_option`) The key your page binds to the same action, shown at the item's end as lc_kbd shows it, such as "s" or "mod+shift+d", and said through aria-keyshortcuts; the kit doesn't press it
- `tone:` (:default, :destructive) destructive for an action that deletes or leaves

## lc_menu_radio

Rails:

```ruby
lc_menu_radio(label = nil, checked:, value: nil, href: nil, tone: :default, icon: nil, leading: nil, hint: nil, method: nil, params: {}, form_attributes: {}, **attributes, &block)
```

TypeScript:

`LcMenuRadio`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcMenuRadio({
  label,
  checked,
  value = undefined,
  href = undefined,
  tone = "default",
  icon = undefined,
  leading = undefined,
  hint = undefined,
  method = undefined,
  params = {},
  formAttributes = {},
  ...attributes,
  children,
})
```

- `checked:` (true, false; only `lc_menu_checkbox`, `lc_menu_radio`) Whether it is chosen
- `value:` (only `lc_menu_radio`) Sent with lc-menu:choose
- As above: `form_attributes:`, `hint:`, `href:`, `icon:`, `leading:`, `method:`, `params:`, `tone:`

## lc_menu_checkbox

Rails:

```ruby
lc_menu_checkbox(label = nil, checked:, tone: :default, variant: :check, icon: nil, leading: nil, hint: nil, **attributes, &block)
```

TypeScript:

`LcMenuCheckbox`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcMenuCheckbox({
  label,
  checked,
  tone = "default",
  variant = "check",
  icon = undefined,
  leading = undefined,
  hint = undefined,
  ...attributes,
  children,
})
```

- `variant:` (:check, :switch; only `lc_menu_checkbox`) switch draws a switch where the check would be, for a setting that turns on and off
- As above: `checked:`, `hint:`, `icon:`, `leading:`, `tone:`

## lc_menu_group

Rails:

```ruby
lc_menu_group(label, id:, **attributes, &block)
```

TypeScript:

`LcMenuGroup`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcMenuGroup({ label, id, ...attributes, children })
```

- `id:` The group's id, which its label's id starts from

## lc_menu_trigger_attributes

Rails:

```ruby
lc_menu_trigger_attributes(id, **attributes)
```

TypeScript:

`LcMenuTriggerAttributes`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcMenuTriggerAttributes({ id, ...attributes })
```

## Keyboard and ARIA

Pattern: [Menu button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/)
- `Enter` `Space`: On the trigger, opens the menu on its first item; on an item, chooses it
- `ArrowDown`: On the trigger, opens the menu on its first item; in the menu, moves to the next item, from the last to the first
- `ArrowUp`: On the trigger, opens the menu on its last item; in the menu, moves to the previous item, from the first to the last
- `Home` `End`: Moves to the first or the last item
- `letter`: Moves to the next item whose label starts with it; a word typed quickly matches the start of a label
- `Escape`: Closes the menu and puts focus back on its trigger
- `Tab`: Closes the menu and moves on from its trigger
- `aria-haspopup`: menu, on the trigger, with aria-expanded while the menu is open and aria-controls naming it
- `role=menu`: The panel, named by label:
- `role=menuitem`: Each lc_menu_option; lc_menu_radio is a menuitemradio and lc_menu_checkbox a menuitemcheckbox, with aria-checked
- `aria-disabled`: On an item that can't be chosen: it still takes focus, so it can be found
- `aria-current`: page, on an item that links to the page the reader is on
- `aria-keyshortcuts`: On an option with shortcut:, its key; mod is said as both Control and Meta
- `role=group`: lc_menu_group, named by its label

## Keyboard and ARIA

- `aria-haspopup`: menu or dialog, with aria-expanded and aria-controls naming the panel

## Examples

Actions:

Rails:

```erb
<%= lc_menu id: "my-menu-menu", label: "Project actions" do %>
  <%= lc_menu_option "Edit project", href: "/components/input" %>
  <%= lc_menu_option "Duplicate project" %>
  <%= lc_menu_option "Archive project", tone: :destructive %>
<% end %>
```

TypeScript:

```tsx
<LcMenu id="my-menu-menu" label="Project actions">
  <LcMenuOption label="Edit project" href="/components/input" />
  <LcMenuOption label="Duplicate project" />
  <LcMenuOption label="Archive project" tone="destructive" />
</LcMenu>
```
