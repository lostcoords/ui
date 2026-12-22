# List group

Grouped rows of settings, with a heading and footnote.

Online: https://ui.lostcoords.com/components/list_group

## lc_list_section

Rails:

```ruby
lc_list_section(heading, footnote: nil, level: 2, **attributes, &block)
```

TypeScript:

`LcListSection`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcListSection heading footnote? level={2} {...attributes}>{children}</LcListSection>
```

- `footnote:` A note under the group
- `level:` (2, 1, 3, 4, 5, 6) The heading's level

## lc_list_group

Rails:

```ruby
lc_list_group(variant: :grouped, **attributes, &block)
```

TypeScript:

`LcListGroup`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcListGroup variant="grouped" {...attributes}>{children}</LcListGroup>
```

- `variant:` (:grouped, :plain) plain drops the rows' panels: rows on the surface around them, a hairline apart, for a list inside a popover, a dialog or a card

## lc_list_row

Rails:

```ruby
lc_list_row(title = nil, subtitle: nil, icon: nil, href: nil, link_attributes: {}, padding: :md, tone: :default, collapsible: false, open: false, as: :div, **attributes, &block)
```

TypeScript:

`LcListRow`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcListRow
  title
  subtitle?
  icon?
  href?
  linkAttributes={{}}
  padding="md"
  tone="default"
  collapsible={false}
  open={false}
  as="div"
  {...attributes}
>
  {children}
</LcListRow>
```

- `as:` The row's element otherwise, such as :label around a switch or :button for a row that is one action
- `collapsible:` Makes a titled row a disclosure: the row is its summary with a chevron that turns, and the block opens below it
- `href:` Makes it a link: with a title the title is the link and covers the row, so the block can hold controls of its own; without one the row is the <a>. For a linked row, add one class to the row. On hover or keyboard focus, lc-feedback-quiet underlines the title, lc-feedback-standard fills the surface and lc-feedback-elevated adds a shadow to the fill. All three deepen the fill on press and leave trailing actions independent.
- `icon:` A Heroicon name, or your own markup such as a logo
- `link_attributes:` With a title and href:, attributes for the title's link, such as data: { turbo_frame: "_top" }
- `open:` Starts a collapsible row open
- `padding:` (:md, :sm, :lg, :none) Its padding above and below: sm a step less, for a dense list, lg a step more; its sides stay, so its text lines up with the group's other rows and heading. none drops it all, for content that pads itself
- `subtitle:` A second line under the title
- `tone:` (:default, :destructive) destructive is the row that deletes or leaves: destructive ink, and a destructive hover on a link or button

## lc_list_choice

Rails:

```ruby
lc_list_choice(title = nil, name:, value:, checked: false, type: :radio, subtitle: nil, icon: nil, disabled: false, input_attributes: {}, **attributes, &block)
```

TypeScript:

`LcListChoice`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcListChoice
  title
  name
  value
  checked={false}
  type="radio"
  subtitle?
  icon?
  disabled={false}
  inputAttributes={{}}
  {...attributes}
>
  {children}
</LcListChoice>
```

- `checked:` Starts chosen
- `disabled:` Disables its hidden input
- `icon:` As on lc_list_row
- `input_attributes:` Attributes for the hidden input
- `name:` The input's name
- `subtitle:` As on lc_list_row
- `type:` (:radio, :checkbox) A radio, or a checkbox for a choice of several
- `value:` The input's value

## lc_list_item

Rails:

```ruby
lc_list_item(title, subtitle: nil, icon: nil, link: nil, link_attributes: {}, tone: :default, as: :div, **attributes, &block)
```

TypeScript:

`LcListItem`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcListItem
  title
  subtitle?
  icon?
  link?
  linkAttributes={{}}
  tone="default"
  as="div"
  {...attributes}
>
  {children}
</LcListItem>
```

- `as:` The element; :button makes it one action filling its row
- `link:` Links the title to this URL and stretches the link over the row it sits in
- `link_attributes:` Attributes for the title's link
- `tone:` (:default, :destructive) As on lc_list_row
- As above: `icon:`, `subtitle:`

## lc_list_field

Rails:

```ruby
lc_list_field(label, icon: nil, id: nil, variant: :surface, as: :div, **attributes, &block)
```

TypeScript:

`LcListField`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcListField label icon? id? variant="surface" as="div" {...attributes}>
  {children}
</LcListField>
```

- `as:` (:div, :fieldset, :span) fieldset names a group of controls with a legend; span sits inside phrasing content
- `icon:` Stands for the label in a narrow row; the label stays the accessible name
- `id:` Makes the label a <label> for the control with this id
- `variant:` (:surface, :plain) plain drops the row's panel, for a field drawn inside another element, such as a collapsible's summary

## lc_row_link

Rails:

```ruby
lc_row_link(href = nil, current: false, pressed: nil, bleed: false, as: nil, **attributes, &block)
```

TypeScript:

`LcRowLink`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcRowLink href current={false} pressed? bleed={false} as? {...attributes}>
  {children}
</LcRowLink>
```

- `as:` (:a, :button, :label) label wraps a control, such as a radio, that the row picks; a link with href, a button without by default
- `bleed:` Pulls the row out by its own padding, so its text lines up with a padded card's and its hover has room
- `current:` (false, true, :page, :auto) On a link, its aria-current: true marks the chosen one of its set, page the page the reader is on, and auto marks page when the link's URL is the page's
- `pressed:` (true, false) On a button: true or false makes it a toggle; pass false to the other rows of the set, and leave it out on a row that only opens something

## Examples

Settings:

Rails:

```erb
<%= lc_list_section "Sign-in methods", id: "my-list_group-methods", footnote: "Keep at least one way to sign in.", class: "w-full max-w-md" do %>
  <%= lc_list_group do %>
    <%= lc_list_row "Email", subtitle: "ada@example.com", icon: "envelope" do %>
      <%= lc_button "Change", variant: :secondary, size: :sm %>
    <% end %>
    <%= lc_list_row "Passkey", subtitle: "Not set up", icon: "key" do %>
      <%= lc_button "Add", variant: :secondary, size: :sm %>
    <% end %>
    <%= lc_list_row "Sign-in alerts", subtitle: "Email me when a new device signs in", icon: "bell", as: :label, class: "cursor-pointer" do %>
      <%= lc_switch nil, bare: true, name: "alerts", checked: true %>
    <% end %>
    <%= lc_list_row "Recovery codes", icon: "document-text", href: "#recovery-codes" do %>
      <%= lc_icon "chevron-right", variant: :mini, class: "size-5 text-muted-foreground rtl:rotate-180" %>
    <% end %>
    <%= lc_list_row "Laptop", subtitle: "Signed in 2 hours ago", icon: "computer-desktop", href: "#laptop" do %>
      <%= lc_icon_button "Sign out", icon: "arrow-right-start-on-rectangle", size: :sm, tooltip: true %>
    <% end %>
    <%= lc_list_row "Delete account", icon: "trash", as: :button, tone: :destructive %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcListSection
  heading="Sign-in methods"
  id="my-list_group-methods"
  footnote="Keep at least one way to sign in."
  class="w-full max-w-md"
>
  <LcListGroup>
    <LcListRow title="Email" subtitle="ada@example.com" icon="envelope">
      <LcButton variant="secondary" size="sm">Change</LcButton>
    </LcListRow>
    <LcListRow title="Passkey" subtitle="Not set up" icon="key">
      <LcButton variant="secondary" size="sm">Add</LcButton>
    </LcListRow>
    <LcListRow
      title="Sign-in alerts"
      subtitle="Email me when a new device signs in"
      icon="bell"
      as="label"
      class="cursor-pointer"
    >
      <LcSwitch bare name="alerts" checked />
    </LcListRow>
    <LcListRow title="Recovery codes" icon="document-text" href="#recovery-codes">
      <LcIcon name="chevron-right" variant="mini" class="size-5 text-muted-foreground rtl:rotate-180" />
    </LcListRow>
    <LcListRow title="Laptop" subtitle="Signed in 2 hours ago" icon="computer-desktop" href="#laptop">
      <LcIconButton label="Sign out" icon="arrow-right-start-on-rectangle" size="sm" tooltip />
    </LcListRow>
    <LcListRow title="Delete account" icon="trash" as="button" tone="destructive" />
  </LcListGroup>
</LcListSection>
```
