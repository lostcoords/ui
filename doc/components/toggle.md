# Toggle

Pressed controls, filter links and radio choices.

Online: https://ui.lostcoords.com/components/toggle

## lc_toggle

Rails:

```ruby
lc_toggle(label = nil, pressed: false, variant: :filled, size: :md, href: nil, current: nil, icon: nil, icon_only: false, tooltip: nil, button_attributes: {}, **attributes, &block)
```

TypeScript:

`LcToggle`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcToggle({
  label,
  pressed = false,
  variant = "filled",
  size = "md",
  href = undefined,
  current = undefined,
  icon = undefined,
  iconOnly = false,
  tooltip = undefined,
  buttonAttributes = {},
  ...attributes,
  children,
})
```

- `button_attributes:` Attributes for the toggle's own button (or link), such as its id:, aria:, data: or disabled:; they join the rest without tooltip:
- `current:` (true, false, :page; only `lc_toggle`) On a link: true for aria-current="true", :page for the page the reader is on
- `href:` (only `lc_toggle`) Makes it a link
- `icon:` A leading icon: a Heroicon name, or your own markup such as an emoji
- `icon_only:` A square of just the icon; the label stays its accessible name
- `pressed:` Starts on; aria: { pressed: } instead means the caller owns the state and the toggle drops its controller. On lc_toggle_to, whether the server's state is on
- `size:` (:md, :sm, :lg) Height and padding
- `tooltip:` Text that describes it, or true to echo the label, as on lc_icon_button; the lc-tooltip span around it is then its outer element, which class: and the other attributes land on
- `variant:` (:filled, :dashed) filled, or dashed with no fill, for an optional choice among chips

Events: `lc-toggle:change`

## lc_toggle_to

Rails:

```ruby
lc_toggle_to(label = nil, url = nil, pressed: false, variant: :filled, size: :md, form_attributes: {}, icon: nil, icon_only: false, tooltip: nil, button_attributes: {}, **attributes, &block)
```

TypeScript:

`LcToggleTo`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcToggleTo({
  label,
  url,
  pressed = false,
  variant = "filled",
  size = "md",
  formAttributes = {},
  icon = undefined,
  iconOnly = false,
  tooltip = undefined,
  buttonAttributes = {},
  ...attributes,
  children,
})
```

- `form_attributes:` (only `lc_toggle_to`) Attributes for button_to's form
- As above: `button_attributes:`, `icon:`, `icon_only:`, `pressed:`, `size:`, `tooltip:`, `variant:`

## Keyboard and ARIA

Pattern: [Button](https://www.w3.org/WAI/ARIA/apg/patterns/button/)
- `aria-pressed`: true while it is on; a press flips it. lc_toggle_to flips it as its form submits, and back if the request fails
- `aria-current`: On a link chip (href:) to the page the reader is on

## Examples

Filters:

Rails:

```erb
<%= lc_inline role: "group", aria: { label: "Topics" } do %>
  <%= lc_toggle "Design", pressed: true %>
  <%= lc_toggle "Writing" %>
  <%= lc_toggle "Research" %>
<% end %>
```

TypeScript:

```tsx
<LcInline role="group" aria-label="Topics">
  <LcToggle label="Design" pressed />
  <LcToggle label="Writing" />
  <LcToggle label="Research" />
</LcInline>
```
