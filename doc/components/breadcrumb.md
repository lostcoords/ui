# Breadcrumb

The path to the current page.

Online: https://ui.lostcoords.com/components/breadcrumb

## lc_breadcrumb

```ruby
lc_breadcrumb(items, label: "Breadcrumb", **attributes)
```

TSX: `LcBreadcrumb`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcBreadcrumb({ items, label = "Breadcrumb", ...attributes })
```

- `label:` Names the navigation

## Examples

Breadcrumb:

```erb
<%= lc_breadcrumb [ [ "Projects", "/components/breadcrumb.html" ], [ "Design system", "/components/breadcrumb.html" ], "Settings" ] %>
```

```tsx
<LcBreadcrumb
  items={[["Projects", "/components/breadcrumb.html"], ["Design system", "/components/breadcrumb.html"], "Settings"]}
/>
```
