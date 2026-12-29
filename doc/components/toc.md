# Table of contents

An "On this page" list that marks the section the reader has scrolled to.

Online: https://ui.lostcoords.com/components/toc

## lc_toc

Rails:

```ruby
lc_toc(label: "On this page", orientation: :vertical, headings: nil, levels: 2..3, scroller: nil, list_attributes: {}, **attributes, &block)
```

TypeScript:

`LcToc`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcToc
  label="On this page"
  orientation="vertical"
  headings?
  levels={}
  scroller?
  listAttributes={{}}
  {...attributes}
>
  {children}
  <LcToc.Link />
</LcToc>
```

- `headings:` Rendered HTML, such as Markdown output, whose headings with an id it lists; or a block
- `label:` Names the navigation
- `levels:` The heading levels headings: lists, the deeper ones nested
- `list_attributes:` Attributes for the list, such as an id a Turbo stream appends links to
- `orientation:` (:vertical, :horizontal) vertical is a column of links along a rule, with a bar that slides up and down; horizontal is one row of links, as section tabs, with an underline that slides sideways and a row that scrolls to keep the current link in view
- `scroller:` A CSS selector for the element that scrolls the sections, when the page doesn't: the nearest element around them that matches it and scrolls, so "#sheet-body, #panel" follows whichever scrolls at the reader's width

Rails:

Parts:

- `toc.link(content, url = nil, indent: false, **attributes, &block)`: `indent:` (only `link`) Nests the entry under the one above it

TypeScript:

Parts:

- `<LcToc.Link url indent={false} {...attributes}>{children}</LcToc.Link>`: `indent:` (only `link`) Nests the entry under the one above it

## Keyboard and ARIA

- `Enter`: Follows the link and focuses its section. The browser handles the fragment and history unless the app intercepts the jump
- `<nav>`: Named by label:
- `aria-current`: location, on the link to the section the reader has scrolled to. Horizontal tabs mark the first linked section before its heading reaches the sticky row. Vertical lists wait for a heading to reach the scroll position

## Examples

Links you list:

Rails:

```erb
<%= lc_toc label: "In this guide", class: "w-full max-w-56" do |toc| %>
  <%= toc.link "Overview", "#overview" %>
  <%= toc.link "Usage", "#usage" %>
  <%= toc.link "Sizes", "#sizes", indent: true %>
  <%# A block replaces the text, for entries with content of your own. %>
  <%= toc.link "#api", class: "flex flex-col" do %>
    <span>API reference</span>
    <span class="text-caption">Every option</span>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcToc label="In this guide" class="w-full max-w-56">
  <LcToc.Link url="#overview">Overview</LcToc.Link>
  <LcToc.Link url="#usage">Usage</LcToc.Link>
  <LcToc.Link url="#sizes" indent>Sizes</LcToc.Link>
  <LcToc.Link url="#api" class="flex flex-col">
    <span>API reference</span>
    <span class="text-caption">Every option</span>
  </LcToc.Link>
</LcToc>
```
