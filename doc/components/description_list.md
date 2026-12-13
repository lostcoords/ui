# Description list

Labelled details, such as record properties.

Online: https://ui.lostcoords.com/components/description_list

## lc_description_list

Rails:

```ruby
lc_description_list(**attributes, &block)
```

TypeScript:

`LcDescriptionList`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcDescriptionList({ ...attributes, children })
```

Parts:

- `list.item(term, detail = nil, **attributes, &block)`

## Examples

Details:

Rails:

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

TypeScript:

```tsx
<LcCard class="w-full">
  <LcHeading level={3} size="subheading">Workspace</LcHeading>
  <LcDescriptionList>
    {(list) => (
      <>
        {list.item({ term: "Owner", detail: "Ada Baker" })}
        {list.item(
          { term: "Plan" },
          <LcBadge tone="primary">Team</LcBadge>,
        )}
        {list.item({ term: "Created", detail: "March 4, 2026" })}
      </>
    )}
  </LcDescriptionList>
</LcCard>
```
