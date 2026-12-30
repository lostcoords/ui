# Sidebar

A collapsible panel beside a workspace. Below md the same panel opens in a side sheet and keeps its scroll position.

Online: https://ui.lostcoords.com/components/sidebar

## lc_sidebar

Rails:

```ruby
lc_sidebar(id:, label:, panel:, drawer: true, **attributes, &block)
```

TypeScript:

`LcSidebar`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcSidebar id label panel drawer {...attributes}>{children}</LcSidebar>
```

- `drawer:` (true, false) Below md (48rem by default), the same panel opens in a drawer at the start edge. Set false to keep the panel inline at every width.
- `id:` The root id. The panel adds -panel and the drawer adds -drawer.
- `label:` Accessible name for the panel and its drawer
- `panel:` Your sidebar content. Put data-lc-sidebar-toggle on a button inside it to close the panel. Set its width with --lc-sidebar-width on the root.

## Keyboard and ARIA

- `Enter` `Space`: Opens the panel from the workspace button or closes it from the panel button
- `Escape`: Closes the open drawer
- `<aside>`: The panel, named by label
- `aria-controls`: Identifies the panel or drawer controlled by each toggle
- `aria-expanded`: Tells both toggle buttons whether the panel is open

## Examples

Review queue and notes:

Rails:

```erb
<% screens = [
  [ "Overview", "The totals now include archived projects." ],
  [ "Search results", "The matching words stay visible in long titles." ],
  [ "Filters", "Clearing the dates keeps the other filters." ],
  [ "No matches", "The reset link returns to all projects." ],
  [ "Project details", "The owner and due date share a line." ],
  [ "Activity", "Updates are grouped by day." ],
  [ "Attachments", "Long filenames keep their extensions." ],
  [ "Image preview", "The caption moves below the photo on phones." ],
  [ "Comments", "Replies show the name of the person quoted." ],
  [ "New project", "The title gets focus when the form opens." ],
  [ "Invitations", "Pending invitations show their expiry date." ],
  [ "Members", "Owners appear first in the list." ],
  [ "Permissions", "The current role stays marked in the menu." ],
  [ "Sharing", "Private links show who has access." ],
  [ "Notifications", "Muted projects have a separate section." ],
  [ "Saved searches", "Each search shows its active filters." ],
  [ "Archive", "Restoring a project keeps its members." ],
  [ "Export", "The download includes the selected dates." ],
  [ "Offline", "The last sync time stays visible." ],
  [ "Recovery", "Retrying a failed save keeps the draft." ]
] %>
<% panel = capture do %>
  <%= lc_inline as: :header, class: "sticky top-0 z-raised h-12 justify-between bg-background ps-inset pe-related" do %>
    <%= lc_heading "Review queue", level: 4, size: :subheading %>
    <%= lc_icon_button "Collapse queue", icon: "chevron-left", size: :sm, data: { lc_sidebar_toggle: true } %>
  <% end %>
  <%= lc_nav_list label: "Screens", scroll: false,
    class: "p-related [--lc-nav-indicator:var(--secondary)] [--accent:color-mix(in_oklab,var(--foreground)_4%,transparent)]" do |nav| %>
    <% screens.each_with_index do |(title, _note), index| %>
      <%= nav.link title, "#my-sidebar-review-#{index}", current: index.zero? ? :page : false,
        data: { lc_dialog_close: true }, class: "scroll-mt-12 lc-press motion-safe:transition-transform duration-(--lc-duration-feedback)" %>
    <% end %>
  <% end %>
<% end %>
<%= lc_sidebar id: "my-sidebar-review", label: "Review queue", panel: panel,
  class: "h-80 w-full overflow-clip rounded-2xl border border-border bg-background [--lc-sheet-bg:var(--background)]" do %>
  <%= lc_inline as: :header, class: "sticky top-0 z-raised h-12 bg-background px-inset" do %>
    <%= lc_icon_button "Show queue", icon: "bars-3", size: :sm, data: { lc_sidebar_toggle: true } %>
    <%= lc_heading "Review notes", level: 4, size: :subheading %>
  <% end %>
  <% screens.each_with_index do |(title, note), index| %>
    <%= lc_stack as: :section, id: "my-sidebar-review-#{index}", gap: :tight,
      class: "scroll-mt-12 px-inset py-related target:bg-accent" do %>
      <%= lc_text title, as: :h5, size: :label %>
      <%= lc_text note, size: :small, tone: :muted %>
    <% end %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
const screens = [
  ["Overview", "The totals now include archived projects."],
  ["Search results", "The matching words stay visible in long titles."],
  ["Filters", "Clearing the dates keeps the other filters."],
  ["No matches", "The reset link returns to all projects."],
  ["Project details", "The owner and due date share a line."],
  ["Activity", "Updates are grouped by day."],
  ["Attachments", "Long filenames keep their extensions."],
  ["Image preview", "The caption moves below the photo on phones."],
  ["Comments", "Replies show the name of the person quoted."],
  ["New project", "The title gets focus when the form opens."],
  ["Invitations", "Pending invitations show their expiry date."],
  ["Members", "Owners appear first in the list."],
  ["Permissions", "The current role stays marked in the menu."],
  ["Sharing", "Private links show who has access."],
  ["Notifications", "Muted projects have a separate section."],
  ["Saved searches", "Each search shows its active filters."],
  ["Archive", "Restoring a project keeps its members."],
  ["Export", "The download includes the selected dates."],
  ["Offline", "The last sync time stays visible."],
  ["Recovery", "Retrying a failed save keeps the draft."]
]
const panel = (
  <>
    <LcInline
      as="header"
      class="sticky top-0 z-raised h-12 justify-between bg-background ps-inset pe-related"
    >
      <LcHeading level={4} size="subheading">Review queue</LcHeading>
      <LcIconButton label="Collapse queue" icon="chevron-left" size="sm" data-lc-sidebar-toggle />
    </LcInline>
    <LcNavList
      label="Screens"
      scroll={false}
      class="p-related [--lc-nav-indicator:var(--secondary)] [--accent:color-mix(in_oklab,var(--foreground)_4%,transparent)]"
    >
      {screens.map(([title, _note], index) => (
        <LcNavList.Link
          url={`#my-sidebar-review-${index}`}
          current={index === 0 ? "page" : false}
          data-lc-dialog-close
          class="scroll-mt-12 lc-press motion-safe:transition-transform duration-(--lc-duration-feedback)"
        >
          {title}
        </LcNavList.Link>
      ))}
    </LcNavList>
  </>
)

<LcSidebar
  id="my-sidebar-review"
  label="Review queue"
  panel={panel}
  class="h-80 w-full overflow-clip rounded-2xl border border-border bg-background [--lc-sheet-bg:var(--background)]"
>
  <LcInline as="header" class="sticky top-0 z-raised h-12 bg-background px-inset">
    <LcIconButton label="Show queue" icon="bars-3" size="sm" data-lc-sidebar-toggle />
    <LcHeading level={4} size="subheading">Review notes</LcHeading>
  </LcInline>
  {screens.map(([title, note], index) => (
    <LcStack
      as="section"
      id={`my-sidebar-review-${index}`}
      gap="tight"
      class="scroll-mt-12 px-inset py-related target:bg-accent"
    >
      <LcText as="h5" size="label">{title}</LcText>
      <LcText size="small" tone="muted">{note}</LcText>
    </LcStack>
  ))}
</LcSidebar>
```
