# Image

An asset with its own width and height, so the page keeps its room while the file loads.

Online: https://ui.lostcoords.com/components/image

## lc_image

Rails:

```ruby
lc_image(source, **attributes)
```

## Examples

Sized from the file:

Rails:

```erb
<%# Width and height come from the file; CSS sets the size, so the page keeps its room before it loads. %>
<%= lc_image "lc-sample.svg", alt: "A rounded bar", class: "w-48 h-auto text-primary" %>
```
