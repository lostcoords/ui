# Card

Surfaces for related content.

Online: https://ui.lostcoords.com/components/card

## lc_card

Rails:

```ruby
lc_card(padding: :md, tone: :default, variant: :default, as: :div, **attributes, &block)
```

TypeScript:

`LcCard`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcCard padding="md" tone="default" variant="default" as="div" {...attributes}>
  {children}
</LcCard>
```

- `as:` The element
- `padding:` (:md, :sm, :lg, :none) Its padding, and the gap between its children: md is --lc-card-padding (the theme's --spacing-inset by default), sm a step less and lg a step more, for a card that holds one roomy block; none drops the padding, the gap and the border and clips to the corners, so rows meet the edge
- `tone:` (:default, :destructive) destructive tints the edge, for a danger zone
- `variant:` (:default, :page, :interactive) page fills it with the page's colour, for a card on a muted band; its tiles and fields then take the page's fills; interactive is a card that is one link or button, which fills, takes a shadow and lifts under the pointer and while it has data-hovered. For an interactive card with a stretched title link, add one class to the card. On hover or keyboard focus, lc-feedback-quiet underlines the title, lc-feedback-standard fills the surface and lc-feedback-elevated adds a shadow to the fill. All three deepen the fill on press and leave trailing actions independent.

## Examples

Default:

Rails:

```erb
<%= lc_card class: "w-full" do %>
  <%= lc_section_header class: "items-start" do %>
    <%= lc_stack gap: :tight do %>
      <%= lc_heading "Project notes", level: 3, size: :subheading %>
      <%= lc_text "Keep related content together.", size: :small, tone: :muted %>
    <% end %>
    <%= lc_button "Edit", variant: :secondary, size: :sm %>
  <% end %>
  <%= lc_text "Notes, links and files for the launch." %>
  <%= lc_inline class: "justify-end" do %>
    <%= lc_button "Archive", variant: :ghost %>
    <%= lc_button "Share" %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcCard class="w-full">
  <LcSectionHeader class="items-start">
    <LcStack gap="tight">
      <LcHeading level={3} size="subheading">Project notes</LcHeading>
      <LcText size="small" tone="muted">Keep related content together.</LcText>
    </LcStack>
    <LcButton variant="secondary" size="sm">Edit</LcButton>
  </LcSectionHeader>
  <LcText>Notes, links and files for the launch.</LcText>
  <LcInline class="justify-end">
    <LcButton variant="ghost">Archive</LcButton>
    <LcButton>Share</LcButton>
  </LcInline>
</LcCard>
```

Compact:

Rails:

```erb
<%= lc_card padding: :sm, class: "w-full" do %>
  <%= lc_stack gap: :tight do %>
    <%= lc_heading "Compact card", level: 3, size: :subheading %>
    <%= lc_text "Padding and gaps tighten together.", size: :small, tone: :muted %>
  <% end %>
  <%= lc_text "A compact summary.", size: :small %>
<% end %>
```

TypeScript:

```tsx
<LcCard padding="sm" class="w-full">
  <LcStack gap="tight">
    <LcHeading level={3} size="subheading">Compact card</LcHeading>
    <LcText size="small" tone="muted">Padding and gaps tighten together.</LcText>
  </LcStack>
  <LcText size="small">A compact summary.</LcText>
</LcCard>
```

Linked card:

Rails:

```erb
<%= lc_card variant: :interactive, class: "w-full" do %>
  <%= lc_stack gap: :tight do %>
    <%= lc_heading level: 3, size: :subheading do %><%= lc_link "Design system", "/components/card.html", stretch: true %><% end %>
    <%= lc_text "Open the project.", size: :small, tone: :muted %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcCard variant="interactive" class="w-full">
  <LcStack gap="tight">
    <LcHeading level={3} size="subheading">
      <LcLink url="/components/card.html" stretch>Design system</LcLink>
    </LcHeading>
    <LcText size="small" tone="muted">Open the project.</LcText>
  </LcStack>
</LcCard>
```
