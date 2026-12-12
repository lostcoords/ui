# Breadcrumb

The path to the current page.

Online: https://ui.lostcoords.com/components/breadcrumb

## lc_breadcrumb

```ruby
lc_breadcrumb(items, label: "Breadcrumb", **attributes)
```

- `label:` Names the navigation

## Examples

Breadcrumb:

```erb
<%= lc_breadcrumb [ [ "Projects", "/components/breadcrumb.html" ], [ "Design system", "/components/breadcrumb.html" ], "Settings" ] %>
```
