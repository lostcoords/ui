# Empty state

A starting point when there is no content yet.

Online: https://ui.lostcoords.com/components/empty_state

## lc_empty_state

```ruby
lc_empty_state(title: nil, text: nil, icon: nil, media: nil, level: 2, variant: :plain, **attributes, &block)
```

- `icon:` A Heroicon in a round badge above
- `level:` (2, 1, 3, 4, 5, 6) The heading's level
- `media:` Your own markup above in place of icon:, such as an illustration or a mascot
- `text:` A line of muted text under it
- `title:` The heading
- `variant:` (:plain, :card) card puts it on an lc_card, which class: and the other attributes then land on

## Examples

Empty state:

```erb
<%= lc_empty_state class: "w-full" do %>
  <%= lc_icon_badge shape: :round, tone: :primary, icon: "folder-plus", size: :lg%>
  <%= lc_stack gap: :tight, class: "max-w-xs" do %>
    <%= lc_heading "No projects yet", level: 3, size: :subheading %>
    <%= lc_text "Create a project to get started.", size: :small, tone: :muted %>
  <% end %>
  <%= lc_button "Create project" %>
<% end %>
```

Title, text and icon on a card:

```erb
<%= lc_empty_state title: "No drafts yet", text: "Drafts you start appear here until you post them.", icon: "pencil-square", variant: :card, class: "w-full" do %>
  <%= lc_button "New draft", icon: "plus" %>
<% end %>
```

An illustration of your own:

```erb
<%# media: takes your own markup in place of the icon badge, such as a mascot or an illustration. %>
<% drawing = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 112 96'%3E%3Cellipse cx='56' cy='86' rx='40' ry='6' fill='%23d9d9d9'/%3E%3Crect x='22' y='20' width='68' height='58' rx='10' fill='%23c9d8c5'/%3E%3Ccircle cx='48' cy='46' r='14' fill='none' stroke='%236b8f71' stroke-width='6'/%3E%3Cpath d='M58 56l14 14' stroke='%236b8f71' stroke-width='6' stroke-linecap='round'/%3E%3C/svg%3E" %>
<%= lc_empty_state title: "Nothing fits", text: "Take off a filter, or look around a station nearby.", media: image_tag(drawing, alt: "", width: 112, height: 96), class: "w-full" do %>
  <%= lc_button "Clear filters", variant: :secondary, icon: "x-mark" %>
<% end %>
```
