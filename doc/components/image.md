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
  <%= lc_link lc_image("cafe-window.webp", alt: "Person working beside a café window", variant: :outline, class: "w-48 h-auto rounded-xl"), "https://commons.wikimedia.org/wiki/File:Good_Things_Come_to_Those_Who_Hustle_(Unsplash).jpg" %>
  <%= lc_image "sample-bar.svg", alt: "A rounded bar", class: "w-48 h-auto text-primary" %>
<% end %>
```

TypeScript:

```tsx
<LcInline gap="group" class="flex-wrap items-start">
  <LcLink url="https://commons.wikimedia.org/wiki/File:Good_Things_Come_to_Those_Who_Hustle_(Unsplash).jpg">
    <LcImage source="cafe-window.webp" alt="Person working beside a café window" variant="outline" class="w-48 h-auto rounded-xl" />
  </LcLink>
  <LcImage source="sample-bar.svg" alt="A rounded bar" class="w-48 h-auto text-primary" />
</LcInline>
```

One destination with or without a photo:

Rails:

```erb
<div class="grid w-full gap-group sm:grid-cols-2">
  <% [ [ "Window seats", "cafe-window.webp", "/components/image.html" ], [ "Night cafés", nil, "/components/card.html" ] ].each do |title, photo, url| %>
    <div class="relative pt-6 pe-3">
      <%= lc_card variant: :interactive, padding: :none do %>
        <% if photo %>
          <%= lc_image photo, alt: "", variant: :outline, class: "aspect-video w-full object-cover" %>
        <% else %>
          <div class="grid aspect-video place-items-center bg-muted text-muted-foreground"><%= lc_icon "photo", class: "size-8" %></div>
        <% end %>
        <div class="p-inset"><%= lc_link title, url, stretch: true %></div>
      <% end %>
      <%= lc_image (photo ? "sun.svg" : "moon.svg"), alt: "", class: "pointer-events-none absolute end-0 top-0 size-16" %>
    </div>
  <% end %>
</div>
```

TypeScript:

```tsx
const albums = [
  { title: "Window seats", photo: "cafe-window.webp", url: "/components/image.html" },
  { title: "Night cafés", photo: null, url: "/components/card.html" },
]

<div class="grid w-full gap-group sm:grid-cols-2">
  {albums.map(({ title, photo, url }) => (
    <div class="relative pt-6 pe-3">
      <LcCard variant="interactive" padding="none">
        {photo ? (
          <LcImage source={photo} alt="" variant="outline" class="aspect-video w-full object-cover" />
        ) : (
          <div class="grid aspect-video place-items-center bg-muted text-muted-foreground"><LcIcon name="photo" class="size-8" /></div>
        )}
        <div class="p-inset"><LcLink url={url} stretch>{title}</LcLink></div>
      </LcCard>
      <LcImage source={photo ? "sun.svg" : "moon.svg"} alt="" class="pointer-events-none absolute end-0 top-0 size-16" />
    </div>
  ))}
</div>
```

Choose a cover and avatar:

Rails:

```erb
<form class="flex w-full max-w-md flex-col items-start gap-content">
  <% [ [ "Cover", %w[sunrise twilight] ], [ "Avatar", %w[sun moon sunrise twilight] ] ].each do |label, choices| %>
    <%= lc_text label, size: :label %>
    <%= lc_toggle_group label: label, name: label.downcase, value: choices.first, layout: :grid, columns: choices.size do %>
      <% choices.each do |choice| %>
        <%= lc_toggle_group_item value: choice, class: "group px-tight" do %>
          <%= lc_image "#{choice}.svg", alt: choice.capitalize, class: (label == "Cover" ? "w-full h-auto rounded-lg" : "aspect-square w-full rounded-full object-cover") %>
          <span class="absolute end-1 top-1 hidden rounded-full bg-foreground p-0.5 text-background group-has-checked:block">
            <%= lc_icon "check" %>
          </span>
        <% end %>
      <% end %>
    <% end %>
  <% end %>
  <%= lc_button "Reset", type: :reset, variant: :ghost, size: :sm %>
</form>
```

TypeScript:

```tsx
const groups = [
  { label: "Cover", choices: ["Sunrise", "Twilight"] },
  { label: "Avatar", choices: ["Sun", "Moon", "Sunrise", "Twilight"] },
] as const

<form class="flex w-full max-w-md flex-col items-start gap-content">
  {groups.map(({ label, choices }) => (
    <>
      <LcText size="label">{label}</LcText>
      <LcToggleGroup label={label} name={label.toLowerCase()} value={choices[0].toLowerCase()} layout="grid" columns={label === "Cover" ? 2 : 4}>
        {choices.map((choice) => (
          <LcToggleGroupItem value={choice.toLowerCase()} class="group px-tight">
            <LcImage source={choice.toLowerCase() + ".svg"} alt={choice} class={label === "Cover" ? "w-full h-auto rounded-lg" : "aspect-square w-full rounded-full object-cover"} />
            <span class="absolute end-1 top-1 hidden rounded-full bg-foreground p-0.5 text-background group-has-checked:block">
              <LcIcon name="check" />
            </span>
          </LcToggleGroupItem>
        ))}
      </LcToggleGroup>
    </>
  ))}
  <LcButton type="reset" variant="ghost" size="sm">Reset</LcButton>
</form>
```
