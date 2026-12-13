# App header

A sticky glass header with your brand, navigation and actions.

Online: https://ui.lostcoords.com/components/app_header

## lc_app_header

Rails:

```ruby
lc_app_header(variant: :thick, bar_attributes: {}, transition_name: nil, **attributes, &block)
```

TypeScript:

`LcAppHeader`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcAppHeader variant="thick" barAttributes={{}} transitionName? {...attributes}>
  {children}
  <LcAppHeader.Start />
  <LcAppHeader.Nav />
  <LcAppHeader.Actions />
</LcAppHeader>
```

- `bar_attributes:` Attributes for the bar, such as a max width
- `transition_name:` Names it for a view transition while one runs, so it stays put as the page changes; a named element is a backdrop root, so the name applies only then
- `variant:` (:thick, :bar) The scrolled bar's look: glass for a bar as wide as the page, bar for one narrower, which reads as a floating pill

Rails:

Parts:

- `header.start(**attributes, &block)`
- `header.nav(**attributes, &block)`
- `header.actions(**attributes, &block)`

TypeScript:

Parts:

- `<LcAppHeader.Start {...attributes}>{children}</LcAppHeader.Start>`
- `<LcAppHeader.Nav {...attributes}>{children}</LcAppHeader.Nav>`
- `<LcAppHeader.Actions {...attributes}>{children}</LcAppHeader.Actions>`

## Examples

Header:

Rails:

```erb
<%# transition_name: "site-nav" names the header while a view transition runs, so it stays put as pages change; lc_dock and lc_nav_list take it too. %>
<%= lc_app_header class: "static w-full" do |header| %>
  <%= header.start do %>
    <a href="#" aria-label="Studio home">
    <span class="grid size-8 place-items-center rounded-xl bg-foreground text-background"><%= lc_icon "square-3-stack-3d", **{ class: "size-4.5", "aria-hidden": true } %></span>
    Studio
    </a>
  <% end %>
  <%= header.nav label: "Workspace", class: "max-sm:hidden" do |nav| %>
    <%= nav.link "Overview", "#", current: :page %>
    <%= nav.link "Projects", "#" %>
  <% end %>
  <%= header.actions do %>
    <%= lc_icon_button "Search", icon: "magnifying-glass", size: :sm %>
    <%= lc_avatar initials: "AL", size: :sm %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcAppHeader class="static w-full">
  <LcAppHeader.Start>
    <a href="#" aria-label="Studio home">
      <span class="grid size-8 place-items-center rounded-xl bg-foreground text-background"> <LcIcon name="square-3-stack-3d" class="size-4.5" aria-hidden /> </span> Studio 
    </a>
  </LcAppHeader.Start>
  <LcAppHeader.Nav label="Workspace" class="max-sm:hidden">
    <LcNavList.Link url="#" current="page">Overview</LcNavList.Link>
    <LcNavList.Link url="#">Projects</LcNavList.Link>
  </LcAppHeader.Nav>
  <LcAppHeader.Actions>
    <LcIconButton label="Search" icon="magnifying-glass" size="sm" />
    <LcAvatar initials="AL" size="sm" />
  </LcAppHeader.Actions>
</LcAppHeader>
```
