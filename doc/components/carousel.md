# Carousel

Photos or cards in a row that swipes and snaps, with previous, next and dots.

Online: https://ui.lostcoords.com/components/carousel

## lc_carousel

Rails:

```ruby
lc_carousel(label:, start: 0, dots: true, previous_label: "Previous slide", next_label: "Next slide", position_label: "%{index} of %{count}", counter: false, viewport_attributes: {}, **attributes, &block)
```

TypeScript:

`LcCarousel`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcCarousel
  label
  start={0}
  dots
  previousLabel="Previous slide"
  nextLabel="Next slide"
  positionLabel={"%{index} of %{count}"}
  counter={false}
  viewportAttributes={{}}
  {...attributes}
>
  {children}
  <LcCarousel.Slide />
</LcCarousel>
```

- `counter:` Shows where the reader is, such as 2 / 5, between previous and next
- `dots:` (true, false) A dot per slide between previous and next
- `label:` Names the carousel, such as "Photos of Sagyo Cafe"
- `next_label:` Names the next button
- `position_label:` Names each slide by its place, and is what the status reads out; %{index} and %{count} stand for the slide and the number of slides
- `previous_label:` Names the previous button
- `start:` (HTML) The slide it opens at, counting from 0
- `viewport_attributes:` Attributes for the row that scrolls

Rails:

Parts:

- `carousel.slide(**attributes, &block)`

TypeScript:

Parts:

- `<LcCarousel.Slide {...attributes}>{children}</LcCarousel.Slide>`

Events: `lc-carousel:change`

## Keyboard and ARIA

Pattern: [Carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)
- `ArrowLeft` `ArrowRight`: Anywhere in the carousel but a field, moves to the previous or next slide in the reading direction; in a dialog, anywhere in the dialog but a field
- `aria-roledescription`: carousel on the carousel, named by label:, and slide on each slide
- `role=group`: Each slide, named by its place, such as 2 of 5
- `aria-current`: true on the dot of the slide shown
- `aria-disabled`: On Previous at the first slide and Next at the last
- `inert`: On each slide wholly out of view, so Tab and a screen reader reach only the slides a reader sees
- `role=status`: Reads out the slide a button or an arrow key moved to, and the slide shown as the dialog around the carousel opens; a swipe isn't read out

## Examples

Photos:

Rails:

```erb
<%# data-lc-carousel-show with data-lc-carousel-index on any element shows that slide and reads it out, here and in a dialog. %>
<%= lc_stack gap: :related, class: "w-full max-w-md" do %>
  <%= lc_carousel label: "Photos of Sagyo Cafe", id: "my-carousel-photos", class: "w-full max-w-md" do |carousel| %>
    <% [ [ "Counter seats by the window", "bg-warning-soft" ], [ "Long table with power outlets", "bg-primary-soft" ], [ "Pour-over at the bar", "bg-success-soft" ],
         [ "The quiet room upstairs", "bg-accent" ], [ "Terrace in the afternoon", "bg-destructive-soft" ] ].each do |caption, fill| %>
      <%= carousel.slide do %>
        <figure class="flex flex-col gap-tight">
          <div class="grid aspect-4/3 place-items-center rounded-2xl text-display <%= fill %>" role="img" aria-label="<%= caption %>">☕</div>
          <figcaption class="text-caption text-muted-foreground"><%= caption %></figcaption>
        </figure>
      <% end %>
    <% end %>
  <% end %>
  <%= lc_button "Show the last photo", variant: :secondary, size: :sm, class: "self-start", data: { lc_carousel_show: "my-carousel-photos", lc_carousel_index: 4 } %>
<% end %>
```

TypeScript:

```tsx
<LcStack gap="related" class="w-full max-w-md">
  <LcCarousel label="Photos of Sagyo Cafe" id="my-carousel-photos" class="w-full max-w-md">
    {[
      ["Counter seats by the window", "bg-warning-soft"],
      ["Long table with power outlets", "bg-primary-soft"],
      ["Pour-over at the bar", "bg-success-soft"],
      ["The quiet room upstairs", "bg-accent"],
      ["Terrace in the afternoon", "bg-destructive-soft"]
    ].map(([caption, fill]) => (
      <LcCarousel.Slide>
        <figure class="flex flex-col gap-tight">
          <div
            class={`grid aspect-4/3 place-items-center rounded-2xl text-display ${fill}`}
            role="img"
            aria-label={`${caption}`}
          >
            ☕
          </div>
          <figcaption class="text-caption text-muted-foreground">{caption}</figcaption>
        </figure>
      </LcCarousel.Slide>
    ))}
  </LcCarousel>
  <LcButton
    variant="secondary"
    size="sm"
    class="self-start"
    data-lc-carousel-show="my-carousel-photos"
    data-lc-carousel-index={4}
  >
    Show the last photo
  </LcButton>
</LcStack>
```
