# Image

An image sized from its file, so the page keeps its room while it loads.

Online: https://ui.lostcoords.com/components/image

## lc_image

Rails:

```ruby
lc_image(source, alt:, width: nil, height: nil, **attributes)
```

TypeScript:

`LcImage`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcImage source alt width? height? {...attributes} />
```

- `alt:` (HTML) Describes the image, or an empty string for a decorative one
- `height:` Overrides the asset's height in pixels
- `width:` Overrides the asset's width in pixels

## Examples

Sized from the file:

Rails:

```erb
<%# Width and height come from the file; CSS sets the size, so the page keeps its room before it loads. %>
<%= lc_image "sample-bar.svg", alt: "A rounded bar", class: "w-48 h-auto text-primary" %>
```

TypeScript:

```tsx
<LcImage source="sample-bar.svg" alt="A rounded bar" class="w-48 h-auto text-primary" />
```
