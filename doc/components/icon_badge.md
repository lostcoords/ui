# Icon badge

A small container for a symbol.

Online: https://ui.lostcoords.com/components/icon_badge

## lc_icon_badge

Rails:

```ruby
lc_icon_badge(content = nil, icon: nil, size: :md, shape: :square, variant: :default, tone: :default, **attributes, &block)
```

TypeScript:

`LcIconBadge`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcIconBadge
  icon?
  size="md"
  shape="square"
  variant="default"
  tone="default"
  {...attributes}
>
  {children}
</LcIconBadge>
```

- `icon:` A Heroicon name; content or a block takes an emoji or a glyph of your own
- `shape:` (:square, :round) Its corners: square keeps the kit's radius, round is a circle
- `size:` (:sm, :md, :lg, :xl, HTML) A name, or any step of the spacing scale (7); it sets --lc-icon-badge-size and the glyph is a share of it
- `tone:` (:default, :primary, :success, :warning, :destructive) Its colour role
- `variant:` (:default, :plain) plain drops the tile, so the glyph is the badge, as at the start of a list row

## Examples

Shapes and sizes:

Rails:

```erb
<%= lc_icon_badge icon: "folder", size: :sm %>
<%= lc_icon_badge icon: "folder" %>
<%= lc_icon_badge icon: "document-text", size: :lg %>
<%= lc_icon_badge icon: "document-text", size: :xl %>
<%= lc_icon_badge "🍜", aria: { hidden: true } %>
<%= lc_icon_badge "🍜", size: 7, variant: :plain, aria: { hidden: true } %>
```

TypeScript:

```tsx
<LcIconBadge icon="folder" size="sm" />
<LcIconBadge icon="folder" />
<LcIconBadge icon="document-text" size="lg" />
<LcIconBadge icon="document-text" size="xl" />
<LcIconBadge aria-hidden>🍜</LcIconBadge>
<LcIconBadge size={7} variant="plain" aria-hidden>🍜</LcIconBadge>
```

Round icons and tones:

Rails:

```erb
<%= lc_icon_badge shape: :round, size: :sm, icon: "sparkles", tone: :primary%>
<%= lc_icon_badge shape: :round, icon: "user-plus", size: :lg%>
```

TypeScript:

```tsx
<LcIconBadge shape="round" size="sm" icon="sparkles" tone="primary" />
<LcIconBadge shape="round" icon="user-plus" size="lg" />
```

Your own icons:

Rails:

```erb
<% [ 4, 5, 8, 12 ].each do |size| %>
  <%= lc_icon_badge icon: "rubyonrails", size: size, aria: { hidden: true } %>
  <%= lc_icon_badge icon: "typescript", size: size, aria: { hidden: true } %>
<% end %>
```

TypeScript:

```tsx
{[4, 5, 8, 12].map((size) => (
  <>
    <LcIconBadge icon="rubyonrails" size={size} aria-hidden />
    <LcIconBadge icon="typescript" size={size} aria-hidden />
  </>
))}
```
