# Image

An image sized from its file, so the page keeps its room while it loads.

Online: https://ui.lostcoords.com/components/image

## lc_image

Rails:

```ruby
lc_image(source, alt:, width: nil, height: nil, variant: :plain, **attributes)
```

TypeScript:

`LcImage`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcImage source alt width? height? variant="plain" {...attributes} />
```

- `alt:` (HTML) Describes the image, or an empty string for a decorative one
- `height:` Overrides the asset's height in pixels
- `variant:` (:plain, :outline) Outline draws a faint inset edge around a photograph on either theme
- `width:` Overrides the asset's width in pixels

## Examples

Sized from the file:

Rails:

```erb
<%= lc_inline gap: :group, class: "flex-wrap items-start" do %>
  <%= lc_link lc_image("cafe-400.webp", alt: "Sagyo Cafe entrance", variant: :outline, class: "w-48 h-auto rounded-xl"), "https://sagyo.cafe" %>
  <%= lc_image "sample-bar.svg", alt: "A rounded bar", class: "w-48 h-auto text-primary" %>
<% end %>
```

TypeScript:

```tsx
<LcInline gap="group" class="flex-wrap items-start">
  <LcLink url="https://sagyo.cafe">
    <LcImage source="cafe-400.webp" alt="Sagyo Cafe entrance" variant="outline" class="w-48 h-auto rounded-xl" />
  </LcLink>
  <LcImage source="sample-bar.svg" alt="A rounded bar" class="w-48 h-auto text-primary" />
</LcInline>
```
