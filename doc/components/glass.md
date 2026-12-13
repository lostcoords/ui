# Glass

A translucent surface for controls floating over content.

Online: https://ui.lostcoords.com/components/glass

## lc_glass

Rails:

```ruby
lc_glass(variant: :bar, as: :div, **attributes, &block)
```

TypeScript:

`LcGlass`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcGlass variant="bar" as="div" {...attributes}>{children}</LcGlass>
```

- `as:` The element
- `variant:` (:bar, :panel, :disc, :menu, :picker) Its look: bar a pill with a hairline, panel and menu rounded, disc a round button; menu and picker lift further and go solid on phones

## Examples

Search bar:

Rails:

```erb
<div class="relative isolate grid h-64 w-full grid-cols-[minmax(0,1fr)] place-items-center overflow-hidden rounded-3xl bg-linear-to-br from-success/40 via-warning/40 to-primary/30 p-group">
  <%= lc_glass as: :label, class: "flex w-full max-w-sm items-center gap-related min-h-control-lg px-content" do %>
    <%= lc_icon "magnifying-glass", **{ class: "size-5 text-muted-foreground", "aria-hidden": true } %>
    <input type="search" class="min-w-0 flex-1 bg-transparent outline-none" placeholder="Search expenses" aria-label="Search expenses">
  <% end %>
</div>
```

TypeScript:

```tsx
<div
  class="relative isolate grid h-64 w-full grid-cols-[minmax(0,1fr)] place-items-center overflow-hidden rounded-3xl bg-linear-to-br from-success/40 via-warning/40 to-primary/30 p-group"
>
  <LcGlass
    as="label"
    class="flex w-full max-w-sm items-center gap-related min-h-control-lg px-content"
  >
    <LcIcon name="magnifying-glass" class="size-5 text-muted-foreground" aria-hidden />
    <input
  type="search"
  class="min-w-0 flex-1 bg-transparent outline-none"
  placeholder="Search expenses"
  aria-label="Search expenses"
/>
  </LcGlass>
</div>
```
