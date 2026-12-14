# Badge

Labels, counts and status.

Online: https://ui.lostcoords.com/components/badge

## lc_badge

Rails:

```ruby
lc_badge(content = nil, tone: :default, shape: nil, inline: false, icon: nil, **attributes, &block)
```

TypeScript:

`LcBadge`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcBadge tone="default" shape? inline={false} icon? {...attributes}>{children}</LcBadge>
```

- `icon:` A decorative Heroicon or app icon before the label
- `inline:` Scales the badge to the surrounding text in a sentence
- `shape:` (:square, :round) Square by default, round in running text unless you choose square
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

In a sentence:

Rails:

```erb
<%= lc_stack gap: :inset do %>
  <%= lc_text do %>We read your <%= lc_badge "reviews", inline: true, icon: "star", tone: :warning %> and added <%= lc_badge "live chat", inline: true, icon: "chat-bubble-left", tone: :success %>.<% end %>
  <%= lc_text size: :small, lang: "ja" do %>この機能は<%= lc_badge "ベータ版", inline: true, icon: "sparkles", tone: :primary %>です。<% end %>
<% end %>
```

TypeScript:

```tsx
<LcStack gap="inset">
  <LcText>
    We read your <LcBadge inline icon="star" tone="warning">reviews</LcBadge> and added <LcBadge inline icon="chat-bubble-left" tone="success">live chat</LcBadge>.
  </LcText>
  <LcText size="small" lang="ja">
    この機能は<LcBadge inline icon="sparkles" tone="primary">ベータ版</LcBadge>です。
  </LcText>
</LcStack>
```
