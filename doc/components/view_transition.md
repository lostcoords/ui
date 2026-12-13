# View transitions

Elements that move into their place on the next page as it is visited.

Online: https://ui.lostcoords.com/components/view_transition

## lc_view_transition_meta_tag

Rails:

```ruby
lc_view_transition_meta_tag(crossfade: false, **attributes)
```

TypeScript:

`LcViewTransitionMetaTag`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcViewTransitionMetaTag crossfade={false} {...attributes} />
```

- `crossfade:` Runs a transition on every visit, a crossfade of the whole page where nothing is named; by default a visit from a page with nothing named on screen swaps it plainly

## Examples

Across visits:

Rails:

```erb
<%# In the layout's <head>: The host runs each visit in a view transition. %>
<%= lc_view_transition_meta_tag %>
<%= lc_card class: "max-w-xs" do %>
  <%= lc_stack gap: :related do %>
    <%= lc_heading "Theme switcher", level: 3, size: :subheading, data: { lc_transition_name: "theme-switcher" } %>
    <%= lc_text "This heading moves into the switcher of the same name on the next page.", size: :small, tone: :muted %>
    <%= lc_link "Open the theme switcher", "/components/theme" %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcViewTransitionMetaTag />
<LcCard class="max-w-xs">
  <LcStack gap="related">
    <LcHeading level={3} size="subheading" data-lc-transition-name="theme-switcher">
      Theme switcher
    </LcHeading>
    <LcText size="small" tone="muted">
      This heading moves into the switcher of the same name on the next page.
    </LcText>
    <LcLink url="/components/theme">Open the theme switcher</LcLink>
  </LcStack>
</LcCard>
```

Only the one pressed:

Rails:

```erb
<%# Of several elements with one name, only the one pressed moves into the next page. %>
<%= lc_stack gap: :related, class: "max-w-xs" do %>
  <% %w[Light Dark System].each do |choice| %>
    <%= lc_link "Choose #{choice.downcase} on the theme page", "/components/theme", data: { lc_transition_name: "theme-switcher", lc_transition_pressed_only: "" } %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcStack gap="related" class="max-w-xs">
  {["Light", "Dark", "System"].map((choice) => (
    <LcLink
      url="/components/theme"
      data-lc-transition-name="theme-switcher"
      data-lc-transition-pressed-only=""
    >
      {`Choose ${choice.toLowerCase()} on the theme page`}
    </LcLink>
  ))}
</LcStack>
```

A permanent element kept live:

Rails:

```erb
<%# An element that stays through a visit (a map, data-turbo-permanent) stays live and clickable while the page transitions: give it an id and data-lc-transition-live. %>
<%= lc_card id: "my-view_transition-map", class: "max-w-xs", data: { turbo_permanent: "", lc_transition_live: "" } do %>
  <%= lc_text "A map that stays live under every visit.", size: :small, tone: :muted %>
<% end %>
```

TypeScript:

```tsx
<LcCard
  id="my-view_transition-map"
  class="max-w-xs"
  data-turbo-permanent=""
  data-lc-transition-live=""
>
  <LcText size="small" tone="muted">A map that stays live under every visit.</LcText>
</LcCard>
```
