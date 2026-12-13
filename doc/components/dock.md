# Dock

A floating bar of primary destinations and quick actions at the bottom of a phone screen.

Online: https://ui.lostcoords.com/components/dock

## lc_dock

Rails:

```ruby
lc_dock(until: :sm, transition_name: nil, **attributes, &block)
```

TypeScript:

`LcDock`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcDock({ until = "sm", transitionName = undefined, ...attributes, children })
```

- `transition_name:` Names it for a view transition while one runs (see lc_app_header)
- `until:` (:sm, :md, :lg, false) The breakpoint from which it hides, or false for a dock at every width

Parts:

- `dock.nav(**attributes, &block)`
- `dock.menu(label:, icon: "plus", id: nil, **attributes, &block)`: `icon:` (only `menu`) The button's Heroicon; `id:` (only `menu`) The menu's id; made from the label by default; `label:` (only `menu`) Names the button and its menu
- `dock.action(label, icon:, href: nil, **attributes)`: `href:` (only `action`, `menu_action`) Makes it a link; `icon:` (only `action`, `menu_action`) Its Heroicon
- `menu.action(label, icon:, href: nil, primary: false, **attributes)`: `href:` (only `action`, `menu_action`) Makes it a link; `icon:` (only `action`, `menu_action`) Its Heroicon; `primary:` (only `menu_action`) Fills the main action

## Keyboard and ARIA

- `aria-current`: page, on the link to the page shown in dock.nav
- `aria-haspopup`: menu, on dock.menu's button, which opens an lc_menu

## Examples

Dock with actions:

Rails:

```erb
<%# The transformed frame holds the dock's fixed parts for this preview; in an app they sit on the screen. While a dock shows, the body's end keeps --lc-dock-room clear. Tabs elsewhere on the page with dock_until: :sm become the dock's destinations below sm; an lc_dock then holds only the menu. %>
<div class="relative h-80 w-full max-w-sm overflow-hidden rounded-3xl bg-background transform-gpu">
  <%= lc_dock until: false do |dock| %>
    <%= dock.nav label: "Sections" do |nav| %>
      <%= nav.link "Home", "#", icon: "home", current: :page %>
      <%= nav.link "Notes", "#", icon: "document-text" %>
      <%= nav.link "People", "#", icon: "users" %>
    <% end %>
    <%= dock.menu label: "Create", id: "dock-specimen-menu" do |menu| %>
      <%= menu.action "New note", icon: "pencil-square", primary: true %>
      <%= menu.action "New project", icon: "rectangle-stack" %>
    <% end %>
  <% end %>
</div>
```

TypeScript:

```tsx
<div class="relative h-80 w-full max-w-sm overflow-hidden rounded-3xl bg-background transform-gpu">
  <LcDock until={false}>
    {(dock) => (
      <>
        {dock.nav(
          { label: "Sections" },
          (nav) => (
            <>
              {nav.link({ label: "Home", url: "#", icon: "home", current: "page" })}
              {nav.link({ label: "Notes", url: "#", icon: "document-text" })}
              {nav.link({ label: "People", url: "#", icon: "users" })}
            </>
          ),
        )}
        {dock.menu(
          { label: "Create", id: "dock-specimen-menu" },
          (menu) => (
            <>
              {menu.action({ label: "New note", icon: "pencil-square", primary: true })}
              {menu.action({ label: "New project", icon: "rectangle-stack" })}
            </>
          ),
        )}
      </>
    )}
  </LcDock>
</div>
```
