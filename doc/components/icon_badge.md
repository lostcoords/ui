# Icon badge

A small container for a symbol.

Online: https://ui.lostcoords.com/components/icon_badge

## lc_icon_badge

```ruby
lc_icon_badge(content = nil, icon: nil, size: :md, shape: :square, variant: :default, tone: :default, **attributes, &block)
```

- `icon:` A Heroicon name; content or a block takes an emoji or a glyph of your own
- `shape:` (:square, :round) Its corners: square keeps the kit's radius, round is a circle
- `size:` (:sm, :md, :lg, :xl, HTML) A name, or any step of the spacing scale (7); it sets --lc-icon-badge-size and the glyph is a share of it
- `tone:` (:default, :primary, :success, :warning, :destructive) Its colour role
- `variant:` (:default, :plain) plain drops the tile, so the glyph is the badge, as at the start of a list row

## Examples

Shapes and sizes:

```erb
<%= lc_icon_badge icon: "folder", size: :sm %>
<%= lc_icon_badge icon: "folder" %>
<%= lc_icon_badge icon: "document-text", size: :lg %>
<%= lc_icon_badge icon: "document-text", size: :xl %>
<%= lc_icon_badge "🍜", aria: { hidden: true } %>
<%= lc_icon_badge "🍜", size: 7, variant: :plain, aria: { hidden: true } %>
```

Round icons and tones:

```erb
<%= lc_icon_badge shape: :round, size: :sm, icon: "sparkles", tone: :primary%>
<%= lc_icon_badge shape: :round, icon: "user-plus", size: :lg%>
```
