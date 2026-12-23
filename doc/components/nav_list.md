# Nav list

Navigation that marks the current page: sidebars, page contents, tab rows and a phone dock.

Online: https://ui.lostcoords.com/components/nav_list

## lc_nav_list

Rails:

```ruby
lc_nav_list(label:, orientation: :vertical, indicator: :fill, size: :md, size_until: nil, slide: false, scroll: :keep, equal: false, dock_until: nil, transition_name: nil, current_path: nil, **attributes, &block)
```

TypeScript:

`LcNavList`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcNavList
  label
  orientation="vertical"
  indicator="fill"
  size="md"
  sizeUntil?
  slide={false}
  scroll="keep"
  equal={false}
  dockUntil?
  transitionName?
  currentPath?
  {...attributes}
>
  {children}
  <LcNavList.Current? />
  <LcNavList.Link />
  <LcNavList.Group />
</LcNavList>
```

- `current_path:` (only `lc_nav_list`) The path of the page the reader is on, which a link with current: auto compares its URL with; the request's path by default
- `dock_until:` (:sm, :md, :lg, false) Docks the links horizontally below this breakpoint and restores their orientation from it up. A vertical sidebar needs ungrouped links with the fill indicator. Only horizontal lists accept false to dock at every width
- `equal:` Gives each link an equal share of the row's width, as tabs, instead of the width of its text; a row too narrow for them still scrolls. Needs orientation: :horizontal
- `indicator:` (:fill, :underline) How the current link is marked: a fill behind it, or a bar under it over a rule, as tabs
- `label:` Names the navigation
- `orientation:` (:vertical, :horizontal) vertical is a column of links; horizontal lays them in one row that scrolls sideways and keeps the current link in view
- `scroll:` (:keep, :top, false) Where the page is after a link swaps a frame, set before the new content paints: keep leaves it unless the frame's top (the row, when it is inside the frame) has gone above the sticky offset, and then brings it to that line; top always puts the frame's top at that line; false leaves the scroll to the app
- `size:` (:md, :sm) sm is the compact row, for links that must fit a phone: less space either side of each link's text
- `size_until:` (:sm, :md, :lg) Makes the row compact (size: :sm) below this breakpoint and ordinary from it up, where size: :sm is compact at every width
- `slide:` Slides the mark to the link pressed, over a transform, for a list that its links do not replace (tabs that show or hide panels, anchors); a list a frame or a visit replaces has no mark to slide, so its mark is simply at the new link, as it is by default
- `transition_name:` Names it for a view transition while one runs (see lc_app_header)

Rails:

Parts:

- `nav.current?`
- `nav.link(content = nil, url = nil, icon: nil, current: :auto, count: nil, **attributes, &block)`: `count:` (only `link`) A muted number after the label; `current:` (:auto, :page, false; only `link`) aria-current: page marks the page the reader is on; auto does when the link's URL is the page's, false never; `icon:` (only `link`) A Heroicon before the label
- `nav.group(title, **attributes, &block)`

TypeScript:

Parts:

- `<LcNavList.Current? />`
- 
  ```tsx
  <LcNavList.Link url icon? current="auto" count? {...attributes}>
    {children}
  </LcNavList.Link>
  ```: `count:` (only `link`) A muted number after the label; `current:` (:auto, :page, false; only `link`) aria-current: page marks the page the reader is on; auto does when the link's URL is the page's, false never; `icon:` (only `link`) A Heroicon before the label
- `<LcNavList.Group title {...attributes}>{children}</LcNavList.Group>`

## Keyboard and ARIA

- `<nav>`: Named by label:
- `aria-current`: page, on the link to the page shown, and on a link as soon as it is pressed

## Examples

Sidebar:

Rails:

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

TypeScript:

```tsx
<LcNavList label="Settings" class="w-full max-w-60">
  <LcNavList.Group title="Workspace">
    <LcNavList.Link url="#general" current="page">General</LcNavList.Link>
    <LcNavList.Link url="#members">Members</LcNavList.Link>
    <LcNavList.Link url="#billing">Billing</LcNavList.Link>
  </LcNavList.Group>
  <LcNavList.Group title="Account">
    <LcNavList.Link url="#profile">Profile</LcNavList.Link>
    <LcNavList.Link url="#notifications">Notifications</LcNavList.Link>
  </LcNavList.Group>
</LcNavList>
```

One sidebar that docks below md:

Rails:

```erb
<%# Keep the links together. Short labels fit the dock and aria-label gives the full destination. The transformed wrapper contains the dock for this preview only. %>
<div class="w-full transform-gpu min-h-36 py-content md:max-w-60 [--lc-dock-edge:0px]">
  <%= lc_nav_list label: "Library", dock_until: :md do |nav| %>
    <%= nav.link "Home", "#home", icon: "home", current: :page %>
    <%= nav.link "New", "#recent", icon: "clock", aria: { label: "New releases" } %>
    <%= nav.link "Find", "#find", icon: "magnifying-glass", aria: { label: "Find books" } %>
    <%= nav.link "List", "#list", icon: "bookmark", aria: { label: "List of saved books" } %>
    <%= nav.link "You", "#account", icon: "user", aria: { label: "You and your account" } %>
  <% end %>
</div>
```

TypeScript:

```tsx
<div class="w-full transform-gpu min-h-36 py-content md:max-w-60 [--lc-dock-edge:0px]">
  <LcNavList label="Library" dockUntil="md">
    <LcNavList.Link url="#home" icon="home" current="page">Home</LcNavList.Link>
    <LcNavList.Link url="#recent" icon="clock" aria-label="New releases">New</LcNavList.Link>
    <LcNavList.Link url="#find" icon="magnifying-glass" aria-label="Find books">Find</LcNavList.Link>
    <LcNavList.Link url="#list" icon="bookmark" aria-label="List of saved books">List</LcNavList.Link>
    <LcNavList.Link url="#account" icon="user" aria-label="You and your account">You</LcNavList.Link>
  </LcNavList>
</div>
```
