# Skeleton

A placeholder while content loads.

Online: https://ui.lostcoords.com/components/skeleton

## lc_skeleton

```ruby
lc_skeleton(**attributes)
```

## Examples

Placeholder:

```erb
<div class="flex w-full flex-col gap-3" role="status" aria-label="Loading content" aria-busy="true">
  <%= lc_skeleton class: "w-48" %>
  <%= lc_skeleton %>
  <%= lc_skeleton class: "w-3/4" %>
</div>
```
