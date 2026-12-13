# Tabs

Panels of related content behind one tab list, with arrow key navigation.

Online: https://ui.lostcoords.com/components/tabs

## lc_tabs

Rails:

```ruby
lc_tabs(id:, label:, value: nil, tab_param: nil, list_attributes: {}, **attributes, &block)
```

TypeScript:

`LcTabs`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcTabs id label value? tabParam? listAttributes={{}} {...attributes}>
  {children}
  <LcTabs.Panel />
</LcTabs>
```

- `id:` The id each tab's and panel's id starts from
- `label:` Names the tab list
- `list_attributes:` Attributes for the tab list
- `tab_param:` (only `lc_tabs`) A query parameter that keeps the open tab in the page's address, rewritten as a tab is chosen (Back doesn't walk through tabs), so a form in a panel that redirects back, or a reload, lands on the same tab; the tab shown first is the one the address names, unless value: says otherwise
- `value:` (only `lc_tabs`) The value (or label) of the tab shown first; the first by default

Rails:

Parts:

- `tabs.panel(label, value: nil, **attributes, &block)`: `value:` (only `panel`) What lc_tabs' value: and lc-tabs:change call it; its label by default

TypeScript:

Parts:

- `<LcTabs.Panel label value? {...attributes}>{children}</LcTabs.Panel>`: `value:` (only `panel`) What lc_tabs' value: and lc-tabs:change call it; its label by default

Events: `lc-tabs:change`

## Keyboard and ARIA

Pattern: [Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)
- `ArrowLeft` `ArrowRight`: Selects the previous or next tab and shows its panel; past either end it wraps round, and in right-to-left text the arrows swap
- `Home` `End`: Selects the first or the last tab
- `role=tablist`: The row of tabs, named by label:
- `role=tab`: Each tab, with aria-controls naming its panel; only the selected tab is in the Tab order
- `aria-selected`: true on the tab whose panel shows
- `role=tabpanel`: Each panel, named by its tab; the others are hidden

## Examples

Tabs:

Rails:

```erb
<%= lc_tabs id: "my-tabs-tabs", label: "Project", class: "w-full" do |tabs| %>
  <% tabs.panel "Overview" do %>
    <%= lc_text "Pages, members and recent changes." %>
  <% end %>
  <% tabs.panel "Activity" do %>
    <%= lc_text "Nothing new this week.", tone: :muted %>
  <% end %>
  <% tabs.panel "Settings" do %>
    <%= lc_switch "Public project", name: "project[public]" %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcTabs id="my-tabs-tabs" label="Project" class="w-full">
  <LcTabs.Panel label="Overview">
    <LcText>Pages, members and recent changes.</LcText>
  </LcTabs.Panel>
  <LcTabs.Panel label="Activity">
    <LcText tone="muted">Nothing new this week.</LcText>
  </LcTabs.Panel>
  <LcTabs.Panel label="Settings">
    <LcSwitch label="Public project" name="project[public]" />
  </LcTabs.Panel>
</LcTabs>
```
