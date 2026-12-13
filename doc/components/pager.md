# Pager

Links to the previous and next pages of a sequence.

Online: https://ui.lostcoords.com/components/pager

## lc_pager

```ruby
lc_pager(previous: nil, next: nil, label: "Pages", variant: :cards, **attributes)
```

TSX: `LcPager`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcPager({
  previous = undefined,
  next = undefined,
  label = "Pages",
  variant = "cards",
  ...attributes,
})
```

- `label:` Names the navigation
- `next:` The page after, as [title, url]; nil for none
- `previous:` The page before, as [title, url]; nil for none
- `variant:` (:cards, :icons) cards shows each page's title; icons is a pair of arrow buttons named by the pages, for a page's header

## Examples

Cards:

```erb
<%= lc_pager previous: [ "Installation", "#" ], next: [ "Theming", "#" ], class: "w-full" %>
```

```tsx
<LcPager previous={["Installation", "#"]} next={["Theming", "#"]} class="w-full" />
```

Arrow buttons for a page header:

```erb
<%= lc_pager previous: [ "Button", "#" ], next: [ "Card", "#" ], label: "Components", variant: :icons %>
```

```tsx
<LcPager previous={["Button", "#"]} next={["Card", "#"]} label="Components" variant="icons" />
```
