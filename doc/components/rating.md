# Rating

Stars to choose a rating with, or to show one.

Online: https://ui.lostcoords.com/components/rating

## lc_rating

Rails:

```ruby
lc_rating(value: nil, name: nil, label: nil, max: 5, clearable: false, **attributes)
```

TypeScript:

`LcRating`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcRating({
  value = undefined,
  name = undefined,
  label = undefined,
  max = 5,
  clearable = false,
  ...attributes,
})
```

- `clearable:` An input starts with a choice of no stars, which submits "", so a rating can be taken back
- `label:` Names the stars: the legend of an input, which needs one; a shown rating reads "4.5 out of 5" unless it is given
- `max:` (HTML) How many stars
- `name:` The radios' name, which makes it an input; without one it only shows value:
- `value:` With name:, the whole number of stars checked to start with; without it, the rating shown, such as 4.5

## Examples

Choose a rating:

Rails:

```erb
<%= lc_rating name: "review[stars]", label: "Your rating", value: 4, clearable: true, hint: "Arrow keys move between the stars." %>
```

TypeScript:

```tsx
<LcRating
  name="review[stars]"
  label="Your rating"
  value={4}
  clearable
  hint="Arrow keys move between the stars."
/>
```

Show a rating:

Rails:

```erb
<div class="flex flex-col gap-related text-sm">
  <p class="flex items-center gap-related"><%= lc_rating value: 4.5 %> <span class="text-muted-foreground">4.5 · 128 reviews</span></p>
  <p class="flex items-center gap-related text-heading"><%= lc_rating value: 3 %> <span class="text-sm text-muted-foreground">3 out of 5</span></p>
</div>
```

TypeScript:

```tsx
<div class="flex flex-col gap-related text-sm">
  <p class="flex items-center gap-related">
    <LcRating value={4.5} />
    <span class="text-muted-foreground">4.5 · 128 reviews</span>
  </p>
  <p class="flex items-center gap-related text-heading">
    <LcRating value={3} />
    <span class="text-sm text-muted-foreground">3 out of 5</span>
  </p>
</div>
```
