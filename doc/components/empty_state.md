# Empty state

A starting point when there is no content yet.

Online: https://ui.lostcoords.com/components/empty_state

## lc_empty_state

Rails:

```ruby
lc_empty_state(title: nil, text: nil, icon: nil, media: nil, level: 2, padding: :lg, variant: :plain, **attributes, &block)
```

TypeScript:

`LcEmptyState`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcEmptyState({
  title = undefined,
  text = undefined,
  icon = undefined,
  media = undefined,
  level = 2,
  padding = "lg",
  variant = "plain",
  ...attributes,
  children,
})
```

- `icon:` A Heroicon in a round badge above
- `level:` (2, 1, 3, 4, 5, 6) The heading's level
- `media:` Your own markup above in place of icon:, such as an illustration or a mascot
- `padding:` (:lg, :md, :none) Its padding: lg is a section's, md the page's inset all round, for one that sits in a list, none for one inside a container that pads
- `text:` A line of muted text under it
- `title:` The heading
- `variant:` (:plain, :card) card puts it on an lc_card, which class: and the other attributes then land on

## Examples

Empty state:

Rails:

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

TypeScript:

```tsx
<LcEmptyState class="w-full">
  <LcIconBadge shape="round" tone="primary" icon="folder-plus" size="lg" />
  <LcStack gap="tight" class="max-w-xs">
    <LcHeading level={3} size="subheading">No projects yet</LcHeading>
    <LcText size="small" tone="muted">Create a project to get started.</LcText>
  </LcStack>
  <LcButton>Create project</LcButton>
</LcEmptyState>
```

In a list, with its own padding:

Rails:

```erb
<%# padding: md for one that sits in a list, none inside a container that pads. %>
<%= lc_empty_state title: "No results", text: "Try another area.", icon: "map-pin", padding: :md, class: "w-full" %>
```

TypeScript:

```tsx
<LcEmptyState
  title="No results"
  text="Try another area."
  icon="map-pin"
  padding="md"
  class="w-full"
/>
```

Title, text and icon on a card:

Rails:

```erb
<%= lc_empty_state title: "No drafts yet", text: "Drafts you start appear here until you post them.", icon: "pencil-square", variant: :card, class: "w-full" do %>
  <%= lc_button "New draft", icon: "plus" %>
<% end %>
```

TypeScript:

```tsx
<LcEmptyState
  title="No drafts yet"
  text="Drafts you start appear here until you post them."
  icon="pencil-square"
  variant="card"
  class="w-full"
>
  <LcButton icon="plus">New draft</LcButton>
</LcEmptyState>
```
