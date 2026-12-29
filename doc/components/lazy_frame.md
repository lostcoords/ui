# Lazy frame

A part of the page that loads as it reaches the screen, with a skeleton until then, and can reload on a timer.

Online: https://ui.lostcoords.com/components/lazy_frame

## lc_lazy_frame

Rails:

```ruby
lc_lazy_frame(id, src:, skeleton: 3, poll: nil, link_label: "Open This Section", link_rel: nil, padding: :none, error_attributes: {}, **attributes, &block)
```

TypeScript:

`LcLazyFrame`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcLazyFrame
  id
  src
  skeleton={3}
  poll?
  linkLabel="Open This Section"
  linkRel?
  padding="none"
  errorAttributes={{}}
  {...attributes}
>
  {children}
</LcLazyFrame>
```

- `error_attributes:` HTML attributes for the row a failed load shows, its message and retry, such as data:
- `link_label:` The link to src: that stands in for the frame without JavaScript
- `link_rel:` The rel attribute on the fallback link, such as "nofollow"
- `padding:` (:none, :sm, :md) Pads what the frame shows of its own until its content arrives (the placeholder, the message and retry a failed load shows, the link without JavaScript), not the content: sm or md, as a card pads, where the frame sits flush in a tile
- `poll:` Reloads it this often, such as "15s" or 15.seconds; nil never does
- `skeleton:` (HTML) How many skeleton lines stand in for the content
- `src:` The URL it loads once it reaches the screen

## Keyboard and ARIA

- `aria-busy`: true on the frame until its content arrives
- `role=alert`: The message a failed load shows, with a button that tries again

## Examples

Loads as it comes into view:

Rails:

```erb
<%= lc_lazy_frame "project-activity", src: example_lazy_frame_path, class: "w-full max-w-sm" %>
```

TypeScript:

```tsx
<LcLazyFrame id="project-activity" src="/examples/lazy-frame" class="w-full max-w-sm" />
```

Reloaded every 15 seconds:

Rails:

```erb
<%= lc_lazy_frame "build-status", src: example_build_status_path, poll: "15s", refresh: "morph", skeleton: 1, class: "w-full max-w-sm" %>
```

TypeScript:

```tsx
<LcLazyFrame
  id="build-status"
  src="/examples/build-status"
  poll="15s"
  refresh="morph"
  skeleton={1}
  class="w-full max-w-sm"
/>
```

When it can't load:

Rails:

```erb
<%# A frame flush in a tile: padding: pads its placeholder, and the message and Try again a failed load shows, as a card pads. %>
<div class="w-full max-w-sm rounded-2xl bg-tile">
  <%= lc_lazy_frame "team-activity", src: "/examples/team-activity", padding: :sm do %>
    <%= lc_skeleton %>
    <%= lc_skeleton class: "w-3/5" %>
  <% end %>
</div>
```

TypeScript:

```tsx
<div class="w-full max-w-sm rounded-2xl bg-tile">
  <LcLazyFrame id="team-activity" src="/examples/team-activity" padding="sm">
    <LcSkeleton />
    <LcSkeleton class="w-3/5" />
  </LcLazyFrame>
</div>
```
