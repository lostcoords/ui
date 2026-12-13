# Search

A full-screen search with grouped results.

Online: https://ui.lostcoords.com/components/search

## lc_search

Rails:

```ruby
lc_search(label:, src: nil, param: "q", placeholder: nil, trigger_label: "Search…", variant: :default, empty: "No results", shortcut: "mod+k", id: "lc-search", history: false, history_limit: 5, history_items: :queries, anchored: false, **attributes, &block)
```

TypeScript:

`LcSearch`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcSearch({
  label,
  src = undefined,
  param = "q",
  placeholder = undefined,
  triggerLabel = "Search…",
  variant = "default",
  empty = "No results",
  shortcut = "mod+k",
  id = "lc-search",
  history = false,
  historyLimit = 5,
  historyItems = "queries",
  anchored = false,
  ...attributes,
  children,
})
```

- `anchored:` Opens as a dropdown from the trigger, or from the nearest element around it marked data-lc-search-anchor, instead of over the whole page: the field lands on that box, the results hang under it, and the page stays clear. Below sm it spans the screen at the box's top
- `empty:` The note for a query with no results; %{query} stands for the query
- `history:` (false, true, HTML) Keeps the queries a person searched with on this device and offers them while the field is empty: true, or the localStorage key to keep them under ("lc-search:<id>" for true)
- `history_items:` (:queries, :results) What history: keeps: the queries searched with, which a press searches again, or the results opened (each one's link, title and detail), which a press opens again
- `history_limit:` (HTML) How many recent queries history: keeps
- `id:` The dialog's id, for a page with two searches
- `label:` Names the dialog and the field
- `param:` The query's parameter
- `placeholder:` The field's placeholder; label: by default
- `shortcut:` The page-wide key that opens it: a letter or digit with a modifier, mod being ⌘ on Apple platforms and Ctrl elsewhere; nil drops it
- `src:` The URL the field requests as the user types, with the query in param:, answered with lc_search_group and lc_search_result
- `trigger_label:` The trigger's text, which names it
- `variant:` (:default, :plain) The trigger's look: default is an icon button on phones and a filled pill with its text from sm up; plain is its icon-less text at every width, with no fill, filling the box it is placed in, for a trigger inside a bar of your own

Events: `lc-search:connect`, `lc-search:query`

## lc_search_group

Rails:

```ruby
lc_search_group(title, **attributes, &block)
```

TypeScript:

`LcSearchGroup`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcSearchGroup({ title, ...attributes, children })
```

## lc_search_result

Rails:

```ruby
lc_search_result(title, url, detail: nil, icon: nil, keywords: nil, **attributes, &block)
```

TypeScript:

`LcSearchResult`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcSearchResult({
  title,
  url,
  detail = undefined,
  icon = undefined,
  keywords = undefined,
  ...attributes,
  children,
})
```

- `detail:` A line of detail under the title
- `icon:` A Heroicon in a badge before it
- `keywords:` Words the browser filter matches without showing them

## Keyboard and ARIA

Pattern: [Dialog (modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- `ArrowDown`: From the field, moves to the first result, or the first recent query while the field is empty; then to the next
- `ArrowUp`: Moves to the previous result; from the first, back to the field
- `Enter`: In the field, opens the first result; on a result, opens it
- `Escape`: Closes search and puts focus back where it was
- `aria-haspopup`: dialog, on the trigger, with aria-controls naming the dialog and aria-keyshortcuts naming shortcut:
- `<dialog>`: Search, a modal dialog named by label:
- `role=search`: The form around the field
- `role=status`: Reads out how many results the query found

## Examples

Filtered in the browser:

Rails:

```erb
<%# Rows rendered in the block are filtered in the browser. Pass src: to have your server answer each query instead. %>
<%= lc_search label: "Search the workspace", placeholder: "Search projects and people…", empty: "Nothing matches %{query}", id: "my-search", shortcut: nil do %>
  <%= lc_search_group "Projects" do %>
    <%= lc_search_result "Fieldwork", "#fieldwork", detail: "A quieter identity for an outdoor journal.", icon: "sun", keywords: "brand identity" %>
    <%= lc_search_result "Sunday House", "#sunday-house", detail: "A welcoming home for a neighborhood bakery.", icon: "home", keywords: "website" %>
  <% end %>
  <%= lc_search_group "People" do %>
    <%= lc_search_result "Alex Lee", "#alex-lee", detail: "Designer", icon: "user" %>
    <%= lc_search_result "Sam Kim", "#sam-kim", detail: "Developer", icon: "user" %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcSearch
  label="Search the workspace"
  placeholder="Search projects and people…"
  empty={"Nothing matches %{query}"}
  id="my-search"
  shortcut={null}
>
  <LcSearchGroup title="Projects">
    <LcSearchResult
  title="Fieldwork"
  url="#fieldwork"
  detail="A quieter identity for an outdoor journal."
  icon="sun"
  keywords="brand identity"
/>
    <LcSearchResult
  title="Sunday House"
  url="#sunday-house"
  detail="A welcoming home for a neighborhood bakery."
  icon="home"
  keywords="website"
/>
  </LcSearchGroup>
  <LcSearchGroup title="People">
    <LcSearchResult title="Alex Lee" url="#alex-lee" detail="Designer" icon="user" />
    <LcSearchResult title="Sam Kim" url="#sam-kim" detail="Developer" icon="user" />
  </LcSearchGroup>
</LcSearch>
```
