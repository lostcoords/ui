# Pagination

Numbered pages of a list, with previous and next, from Pagy or a page and a count.

Online: https://ui.lostcoords.com/components/pagination

## lc_pagination

Rails:

```ruby
lc_pagination(pagy = nil, page: nil, pages: nil, url: nil, slots: nil, label: "Pagination", **attributes, &block)
```

TypeScript:

`LcPagination`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcPagination pagy page? pages? url? slots? label="Pagination" {...attributes}>
  {children}
</LcPagination>
```

- `label:` Names the navigation
- `page:` The current page, without a Pagy object
- `pages:` How many pages there are, without a Pagy object
- `slots:` (HTML) How many places the numbers and gaps take, as Pagy's slots: (its own, else 7); under 7 there is no first and last page and no gap
- `url:` A URL with {page} where the number goes, such as projects_path(page: "{page}")

## Examples

Numbered pages:

Rails:

```erb
<%= lc_pagination page: 3, pages: 8, url: "?page={page}" %>
```

TypeScript:

```tsx
<LcPagination page={3} pages={8} url={"?page={page}"} />
```

In a narrow column:

Rails:

```erb
<%= lc_pagination page: 9, pages: 36, url: "?page={page}", label: "Projects", class: "max-w-xs" %>
```

TypeScript:

```tsx
<LcPagination page={9} pages={36} url={"?page={page}"} label="Projects" class="max-w-xs" />
```

Many pages, with gaps:

Rails:

```erb
<%# With a Pagy object, lc_pagination @pagy reads the page, the count, its slots: and page_url from it. label: tells two lists on a page apart. %>
<%= lc_pagination(page: 9, pages: 36, label: "Search results") { |page| "?page=#{page}" } %>
```

TypeScript:

```tsx
<LcPagination page={9} pages={36} label="Search results">
  {(page) => `?page=${page}`}
</LcPagination>
```
