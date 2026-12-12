# Nav list

Navigation that marks the current page: sidebars, page contents, tab rows and a phone dock.

Online: https://ui.lostcoords.com/components/nav_list

## lc_nav_list

```ruby
lc_nav_list(label:, orientation: :vertical, indicator: :fill, dock_until: nil, transition_name: nil, **attributes, &block)
```

- `dock_until:` (:sm, :md, :lg, false) Makes the row the phone's dock, wherever it is rendered, until this breakpoint, from which it is an ordinary row; false docks it at every width, as lc_dock's until: false
- `indicator:` (:fill, :underline) How the current link is marked: a fill behind it, or a bar under it over a rule, as tabs
- `label:` Names the navigation
- `orientation:` (:vertical, :horizontal) vertical is a column of links; horizontal lays them in one row that scrolls sideways and keeps the current link in view
- `transition_name:` Names it for a view transition while one runs (see lc_app_header)

Parts:

- `nav.current?`
- `nav.link(label = nil, url = nil, icon: nil, current: :auto, count: nil, **attributes, &block)`: `count:` (only `link`) A muted number after the label; `current:` (:auto, :page, false; only `link`) aria-current: page marks the page the reader is on; auto does when the link's URL is the page's, false never; `icon:` (only `link`) A Heroicon before the label
- `nav.group(title, **attributes, &block)`

## Keyboard and ARIA

- `<nav>`: Named by label:
- `aria-current`: page, on the link to the page shown, and on a link as soon as it is pressed

## Examples

Sidebar:

```erb
<%= lc_nav_list label: "Settings", class: "w-full max-w-60" do |nav| %>
  <%= nav.group "Workspace" do %>
    <%= nav.link "General", "#general", current: :page %>
    <%= nav.link "Members", "#members" %>
    <%= nav.link "Billing", "#billing" %>
  <% end %>
  <%= nav.group "Account" do %>
    <%= nav.link "Profile", "#profile" %>
    <%= nav.link "Notifications", "#notifications" %>
  <% end %>
<% end %>
```

Underlined tabs that share the row:

```erb
<%= lc_nav_list label: "Inbox", orientation: :horizontal, indicator: :underline, class: "w-full" do |nav| %>
  <%= nav.link "All", "#all", current: :page, count: 128 %>
  <%= nav.link "Mentions", "#mentions", count: 12 %>
  <%= nav.link "Replies", "#replies", count: 4 %>
  <%= nav.link "Archived", "#archived" %>
<% end %>
```
