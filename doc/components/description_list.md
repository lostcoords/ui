# Description list

Labelled details, such as record properties.

Online: https://ui.lostcoords.com/components/description_list

## lc_description_list

```ruby
lc_description_list(**attributes, &block)
```

Parts:

- `list.item(term, detail = nil, **attributes, &block)`

## Examples

Details:

```erb
<%= lc_card class: "w-full" do %>
  <%= lc_heading "Workspace", level: 3, size: :subheading %>
  <%= lc_description_list do |list| %>
    <%= list.item "Owner", "Ada Baker" %>
    <%= list.item "Plan" do %>
      <%= lc_badge "Team", tone: :primary %>
    <% end %>
    <%= list.item "Created", "March 4, 2026" %>
  <% end %>
<% end %>
```
