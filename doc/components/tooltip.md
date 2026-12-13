# Tooltip

A short hint on hover and keyboard focus.

Online: https://ui.lostcoords.com/components/tooltip

## lc_tooltip

Rails:

```ruby
lc_tooltip(text, describes: false, id: nil, side: :top, **attributes, &block)
```

TypeScript:

`LcTooltip`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcTooltip({
  text,
  describes = false,
  id = undefined,
  side = "top",
  ...attributes,
  children,
})
```

- `describes:` Points the trigger's aria-describedby at the tooltip, for text that adds to the trigger's name; leave it out when it repeats the name
- `id:` The tooltip's id; a random one by default, unique across Turbo renders
- `side:` (:top, :bottom) Which side of the trigger it shows on

## Keyboard and ARIA

Pattern: [Tooltip](https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/)
- `Escape`: Hides the tip; its trigger keeps focus
- `role=tooltip`: The tip, with describes: true
- `aria-describedby`: With describes: true, on the trigger, naming the tip; without it the tip is aria-hidden, since it repeats the trigger's name

## Examples

Tooltips:

Rails:

```erb
<%= lc_inline gap: :content do %>
  <%= lc_tooltip "Copy a link to this page", describes: true, id: "my-tooltip-copy-tip" do |tip| %>
    <%= lc_icon_button "Copy link", icon: "link", **tip %>
  <% end %>
  <%= lc_icon_button "Delete", icon: "trash", tooltip: true %>
  <%= lc_tooltip "Only owners can archive", describes: true, id: "my-tooltip-archive-tip", side: :bottom do |tip| %>
    <%= lc_button "Archive", variant: :secondary, **tip %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcInline gap="content">
  <LcTooltip text="Copy a link to this page" describes id="my-tooltip-copy-tip">
    {(tip) => (
      <LcIconButton label="Copy link" icon="link" {...tip} />
    )}
  </LcTooltip>
  <LcIconButton label="Delete" icon="trash" tooltip />
  <LcTooltip text="Only owners can archive" describes id="my-tooltip-archive-tip" side="bottom">
    {(tip) => (
      <LcButton variant="secondary" {...tip}>Archive</LcButton>
    )}
  </LcTooltip>
</LcInline>
```
