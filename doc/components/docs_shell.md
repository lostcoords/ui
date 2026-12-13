# Docs shell

A documentation page: a sidebar of pages, the page and a contents column, with a menu on phones.

Online: https://ui.lostcoords.com/components/docs_shell

## lc_docs_shell

Rails:

```ruby
lc_docs_shell(navigation:, contents: nil, menu_label: "Menu", sidebar_label: "Documentation sidebar", main_attributes: {}, **attributes, &block)
```

- `contents:` The column beside the page from xl, usually lc_toc; it stacks whatever you pass, such as a toc above a list of related pages
- `main_attributes:` Attributes for the <main>, such as a max width for a reading page
- `menu_label:` Names the menu that holds the navigation below lg
- `navigation:` The sidebar, usually lc_nav_list; below lg it fills a menu above the page
- `sidebar_label:` Names the sidebar

## Keyboard and ARIA

- `<aside>`: Each sidebar, named and in the Tab order, so the keyboard can scroll it

## Examples

Sidebar, page and contents:

Rails:

```erb
<% navigation = lc_nav_list label: "Guides" do |nav| %>
  <%= nav.link "Introduction", "#", current: :page %>
  <%= nav.link "Install", "#" %>
  <%= nav.link "Upgrading", "#" %>
<% end %>
<%# The contents column stacks what it is given: here a toc above a list of related pages. %>
<% contents = capture do %>
  <%= lc_toc { |toc| toc.link "Requirements", "#requirements" } %>
  <%= lc_stack gap: :tight do %>
    <%= lc_text "Related", size: :small, tone: :muted %>
    <%= lc_text(size: :small) { lc_link "Billing", "#" } %>
  <% end %>
<% end %>
<%# main_attributes: { id: nil } only because this page has a main of its own. %>
<%= lc_docs_shell navigation:, contents:, menu_label: "Guides", main_attributes: { id: nil } do %>
  <%= lc_stack gap: :section do %>
    <%= lc_section title: "Requirements", id: "requirements", anchor: true do %>
      <%= lc_text "An account with owner access.", size: :small, tone: :muted %>
    <% end %>
    <%= lc_pager previous: [ "Introduction", "#" ], next: [ "Upgrading", "#" ] %>
  <% end %>
<% end %>
```
