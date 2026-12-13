# Badge

Labels, counts and status.

Online: https://ui.lostcoords.com/components/badge

## lc_badge

Rails:

```ruby
lc_badge(content = nil, tone: :default, shape: :square, **attributes, &block)
```

TypeScript:

`LcBadge`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcBadge({ children, tone = "default", shape = "square", ...attributes })
```

- `shape:` (:square, :round) Its corners: square keeps the kit's small radius, round is a pill
- `tone:` (:default, :primary, :success, :warning, :destructive) Its colour role

## Examples

Tones:

Rails:

```erb
<%= lc_badge "Draft" %>
<%= lc_badge "Published", tone: :primary %>
<%= lc_badge "Complete", tone: :success %>
<%= lc_badge "Needs attention", tone: :warning %>
<%= lc_badge "Failed", tone: :destructive %>
```

TypeScript:

```tsx
<LcBadge>Draft</LcBadge>
<LcBadge tone="primary">Published</LcBadge>
<LcBadge tone="success">Complete</LcBadge>
<LcBadge tone="warning">Needs attention</LcBadge>
<LcBadge tone="destructive">Failed</LcBadge>
```

Pill status:

Rails:

```erb
<%= lc_badge "On track", tone: :primary, shape: :round %>
<%= lc_badge "Pending", shape: :round %>
<%= lc_badge "3 errors", tone: :destructive, shape: :round %>
```

TypeScript:

```tsx
<LcBadge tone="primary" shape="round">On track</LcBadge>
<LcBadge shape="round">Pending</LcBadge>
<LcBadge tone="destructive" shape="round">3 errors</LcBadge>
```
