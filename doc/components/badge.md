# Badge

Labels, counts and status.

Online: https://ui.lostcoords.com/components/badge

## lc_badge

```ruby
lc_badge(content = nil, tone: :default, shape: :square, **attributes, &block)
```

- `shape:` (:square, :round) Its corners: square keeps the kit's small radius, round is a pill
- `tone:` (:default, :primary, :success, :warning, :destructive) Its colour role

## Examples

Tones:

```erb
<%= lc_badge "Draft" %>
<%= lc_badge "Published", tone: :primary %>
<%= lc_badge "Complete", tone: :success %>
<%= lc_badge "Needs attention", tone: :warning %>
<%= lc_badge "Failed", tone: :destructive %>
```

Pill status:

```erb
<%= lc_badge "On track", tone: :primary, shape: :round %>
<%= lc_badge "Pending", shape: :round %>
<%= lc_badge "3 errors", tone: :destructive, shape: :round %>
```
