# Infinite scroll

A list that adds its next page as the reader reaches its end.

Online: https://ui.lostcoords.com/components/infinite_scroll

## lc_infinite_scroll

Rails:

```ruby
lc_infinite_scroll(id, next:, as: :ul, more_label: "Load More", items_attributes: {}, start: :auto, page_param: "page", **attributes, &block)
```

TypeScript:

`LcInfiniteScroll`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcInfiniteScroll
  id
  next
  as="ul"
  moreLabel="Load More"
  itemsAttributes={{}}
  start="auto"
  pageParam="page"
  {...attributes}
>
  {children}
</LcInfiniteScroll>
```

- `as:` (:ul, :ol, :div) The list element
- `items_attributes:` HTML attributes for the list element
- `more_label:` The link to the next page, shown while it loads and without JavaScript
- `next:` The next page: its URL, nil on the last page, or a Pagy object on Rails (anything with page and next, and page_url if it has one)
- `page_param:` The query parameter next: sets to the page number when it builds the URL from a Pagy object without page_url
- `start:` (:auto, :manual) When the first page after this one loads: :auto as the link comes into view, :manual when the link is pressed (every page after it then loads by itself)

Events: `lc-infinite-scroll:load`

## Keyboard and ARIA

- `role=status`: Reads out how many items arrived, or that the next page failed to load
- `aria-busy`: true on the next page's frame while it loads

## Examples

Pages of release notes:

Rails:

```erb
<% page = params.fetch(:page, 1).to_i %>
<%= lc_infinite_scroll "changelog", next: (example_changelog_path(page: page + 1) if DocsChangelog.next_page(page)), items_attributes: { class: "grid" } do %>
  <% DocsChangelog.page(page).each do |entry| %>
    <li id="<%= "entry-#{entry.title.parameterize}" %>" class="flex items-baseline justify-between gap-content border-b py-related">
      <span><%= entry.title %></span>
      <span class="shrink-0 text-sm text-muted-foreground"><%= entry.date %></span>
    </li>
  <% end %>
<% end %>
```
