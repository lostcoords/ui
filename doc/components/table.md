# Table

Native tables with clear headers and subtle row dividers, headers that link to the page sorted by their column, and rows to select for a bulk action.

Online: https://ui.lostcoords.com/components/table

## lc_table

Rails:

```ruby
lc_table(label: nil, scroll: true, variant: :default, padding: :md, table_attributes: {}, sort_param: "sort", direction_param: "direction", page_param: "page", select_name: "ids[]", **attributes, &block)
```

TypeScript:

`LcTable`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcTable
  label?
  scroll
  variant="default"
  padding="md"
  tableAttributes={{}}
  sortParam="sort"
  directionParam="direction"
  pageParam="page"
  selectName="ids[]"
  {...attributes}
>
  {children}
  <LcTable.Sort />
  <LcTable.SelectAll />
  <LcTable.Select />
  <LcTable.Actions />
  <LcTable.ActionsForm />
</LcTable>
```

- `direction_param:` The query parameter a sort link sets to asc or desc
- `label:` Names the scrolling region; or pass aria: { labelledby: } for a heading on the page
- `padding:` (:md, :sm, :lg, :none) Its cells' padding: sm a step less, for a dense table, lg a step more; none keeps the cells' and drops the first and last columns' outer padding, so its text lines up with the text around it, as in a padded card
- `page_param:` The query parameter a sort link drops, so the new order starts on its first page; nil keeps it
- `scroll:` (true, false) false renders the bare table, for one that always fits
- `select_name:` The name each row's checkbox submits its value under
- `sort_param:` The query parameter a sort link sets to its column's key
- `table_attributes:` Attributes for the <table>; class: and the rest land on the outer element: the selection's wrapper, else the region that scrolls, else the table
- `variant:` (:default, :framed) framed rounds the region that scrolls and draws a hairline around it, for a table on its own on the page

Rails:

Parts:

- `table.sort(label, key, default: nil, first: :asc, direction: nil, **attributes)`: `default:` (:asc, :desc; only `sort`) Marks the column the page is sorted by when the request names no sort, in this direction; `direction:` (:asc, :desc; only `sort`) Sorts the column one way only: every press asks for this order, never the reverse; `first:` (:asc, :desc; only `sort`) The order a press on the column asks for while it isn't the sort: desc for dates and amounts, newest or largest first
- `table.select_all(matching: nil, matching_name: "all_matching", **attributes)`: `matching:` (HTML; only `select_all`) How many rows match across every page: once every row shown is selected, the bar offers to select them all; `matching_name:` (only `select_all`) The hidden field the actions form sends, with the value true, while every matching row is selected
- `table.select(value, label:, checked: false, **attributes)`: `checked:` (only `select`) Starts selected; `label:` (only `select`) Names the row's checkbox: "Select <label>"
- `table.actions(url, **attributes, &block)`
- `table.actions_form`

TypeScript:

Parts:

- `<LcTable.Sort label key default? first="asc" direction? {...attributes} />`: `default:` (:asc, :desc; only `sort`) Marks the column the page is sorted by when the request names no sort, in this direction; `direction:` (:asc, :desc; only `sort`) Sorts the column one way only: every press asks for this order, never the reverse; `first:` (:asc, :desc; only `sort`) The order a press on the column asks for while it isn't the sort: desc for dates and amounts, newest or largest first
- `<LcTable.SelectAll matching? matchingName="all_matching" {...attributes} />`: `matching:` (HTML; only `select_all`) How many rows match across every page: once every row shown is selected, the bar offers to select them all; `matching_name:` (only `select_all`) The hidden field the actions form sends, with the value true, while every matching row is selected
- `<LcTable.Select value label checked={false} {...attributes} />`: `checked:` (only `select`) Starts selected; `label:` (only `select`) Names the row's checkbox: "Select <label>"
- `<LcTable.Actions url {...attributes}>{children}</LcTable.Actions>`
- `<LcTable.ActionsForm />`

Events: `lc-table:change`

## Keyboard and ARIA

Pattern: [Table](https://www.w3.org/WAI/ARIA/apg/patterns/table/)
- `Space`: On a row's checkbox, selects or clears the row
- `Shift+Space`: On a row's checkbox, gives every row from the last one chosen to this one its state, as a Shift-click does
- `Escape`: Clears the selection
- `role=region`: The wrapper that scrolls a wide table, named by label: and in the Tab order, so the keyboard can scroll it
- `aria-sort`: On the header of the column the table is sorted by: ascending or descending
- `role=group`: The selection bar, named by its count
- `role=status`: Reads out how many rows are selected

## Examples

Records:

Rails:

```erb
<%= lc_table label: "Recent activity" do %>
    <caption>Recent activity</caption>
    <thead>
      <tr><th scope="col">Project</th><th scope="col">Status</th><th scope="col" class="text-end">Members</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">Team dashboard</th><td>Active</td><td class="text-end tabular-nums">4</td></tr>
      <tr><th scope="row">Personal site</th><td>Active</td><td class="text-end tabular-nums">1</td></tr>
    </tbody>
  <% end %>
```

TypeScript:

```tsx
<LcTable label="Recent activity">
  <caption>Recent activity</caption>
  <thead>
    <tr>
      <th scope="col">Project</th>
      <th scope="col">Status</th>
      <th scope="col" class="text-end">Members</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th scope="row">Team dashboard</th>
      <td>Active</td>
      <td class="text-end tabular-nums">4</td>
    </tr>
    <tr>
      <th scope="row">Personal site</th>
      <td>Active</td>
      <td class="text-end tabular-nums">1</td>
    </tr>
  </tbody>
</LcTable>
```
