# Skeleton

A placeholder while content loads.

Online: https://ui.lostcoords.com/components/skeleton

## lc_skeleton

Rails:

```ruby
lc_skeleton(shape: :line, height: nil, **attributes)
```

TypeScript:

`LcSkeleton`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcSkeleton shape="line" height? {...attributes} />
```

- `height:` (HTML, :sm, :md, :lg) How tall it is: a line of text by default; a number of --spacing steps (14 is 3.5rem), or sm, md or lg for the height of a control of that size, to stand where one will be
- `shape:` (:line, :round, :circle) line is a rounded bar, round a pill, circle a pill as wide as it is tall (an avatar); line and round are full width unless class: sizes them

## Examples

Placeholder:

Rails:

```erb
<div class="flex w-full flex-col gap-related" role="status" aria-label="Loading content" aria-busy="true">
  <%= lc_skeleton class: "w-48" %>
  <%= lc_skeleton %>
  <%= lc_skeleton class: "w-3/4" %>
</div>
```

TypeScript:

```tsx
<div
  class="flex w-full flex-col gap-related"
  role="status"
  aria-label="Loading content"
  aria-busy="true"
>
  <LcSkeleton class="w-48" />
  <LcSkeleton />
  <LcSkeleton class="w-3/4" />
</div>
```

Height and shape:

Rails:

```erb
<%# height: a number of --spacing steps, or sm, md or lg for a control; shape: round or circle. %>
<div class="flex w-full items-center gap-related" role="status" aria-label="Loading" aria-busy="true">
  <%= lc_skeleton shape: :circle, height: 10 %>
  <%= lc_stack gap: :related, class: "min-w-0 flex-1" do %>
    <%= lc_skeleton height: 14, class: "w-56 max-w-[70%]" %>
    <%= lc_skeleton height: 5, class: "w-32" %>
  <% end %>
  <%= lc_skeleton shape: :round, height: :sm, class: "w-24 shrink-0" %>
</div>
```

TypeScript:

```tsx
<div
  class="flex w-full items-center gap-related"
  role="status"
  aria-label="Loading"
  aria-busy="true"
>
  <LcSkeleton shape="circle" height={10} />
  <LcStack gap="related" class="min-w-0 flex-1">
    <LcSkeleton height={14} class="w-56 max-w-[70%]" />
    <LcSkeleton height={5} class="w-32" />
  </LcStack>
  <LcSkeleton shape="round" height="sm" class="w-24 shrink-0" />
</div>
```
