# Skip link

Lets keyboard users jump past repeated navigation.

Online: https://ui.lostcoords.com/components/skip_link

## lc_skip_link

Rails:

```ruby
lc_skip_link(target = "#main", label: "Skip to main content", **attributes)
```

TypeScript:

`LcSkipLink`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcSkipLink({ target, label = "Skip to main content", ...attributes })
```

- `label:` Its text

## Examples

Skip link:

Rails:

```erb
<%# The transformed frame holds the link's fixed position for this preview. In a layout the skip link comes first in the body, so it is the first thing Tab reaches, and it shows at the window's corner. %>
<div class="relative flex min-h-32 w-full max-w-sm items-end rounded-2xl bg-background p-content transform-gpu">
  <%= lc_skip_link "#examples" %>
  <%= lc_text "Tab into this frame: the skip link shows in its corner while it has focus.", size: :small, tone: :muted %>
</div>
```

TypeScript:

```tsx
<div
  class="relative flex min-h-32 w-full max-w-sm items-end rounded-2xl bg-background p-content transform-gpu"
>
  <LcSkipLink target="#examples" />
  <LcText size="small" tone="muted">
    Tab into this frame: the skip link shows in its corner while it has focus.
  </LcText>
</div>
```
