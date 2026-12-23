# Foundations

Typography, spacing and reading rhythm shared by every app.

Online: https://ui.lostcoords.com/components/foundations

## lc_stack

Rails:

```ruby
lc_stack(gap: :content, as: :div, **attributes, &block)
```

TypeScript:

`LcStack`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcStack gap="content" as="div" {...attributes}>{children}</LcStack>
```

- `as:` The element, such as :section, :ul or :form, for layout that carries meaning
- `gap:` (:tight, :related, :heading, :content, :group, :inset, :section, :region) The space between its children

## lc_inline

Rails:

```ruby
lc_inline(gap: :related, as: :div, **attributes, &block)
```

TypeScript:

`LcInline`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcInline gap="related" as="div" {...attributes}>{children}</LcInline>
```

- `as:` The element
- As above: `gap:`

## lc_container

Rails:

```ruby
lc_container(size: :page, as: :div, **attributes, &block)
```

TypeScript:

`LcContainer`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcContainer size="page" as="div" {...attributes}>{children}</LcContainer>
```

- `size:` (:page, :reading, :form) page pads its sides with the gutter or the safe-area inset, whichever is wider; reading and form are narrower measures
- As above: `as:`

## lc_page

Rails:

```ruby
lc_page(layout: :directory, as: :main, **attributes, &block)
```

TypeScript:

`LcPage`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcPage layout="directory" as="main" {...attributes}>{children}</LcPage>
```

- `as:` The element. Use div inside an existing main
- `layout:` (:directory, :article, :settings, :dashboard) Directory stacks results, article limits line length, settings groups fields and dashboard arranges panels in a responsive grid

## lc_split

Rails:

```ruby
lc_split(aside: :md, as: :div, **attributes, &block)
```

TypeScript:

`LcSplit`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcSplit aside="md" as="div" {...attributes}>{children}</LcSplit>
```

- `as:` The element
- `aside:` (:sm, :md, :lg) The aside's width from lg: 16rem, 20rem or 24rem

## lc_columns

Rails:

```ruby
lc_columns(count: 2, as: :div, **attributes, &block)
```

TypeScript:

`LcColumns`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcColumns count={2} as="div" {...attributes}>{children}</LcColumns>
```

- `count:` (2, 3) 2 from lg, or 3 from xl (2 from md)
- As above: `as:`

## lc_section

Rails:

```ruby
lc_section(title:, level: 2, actions: nil, anchor: false, header_from: nil, **attributes, &block)
```

TypeScript:

`LcSection`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcSection title level={2} actions? anchor={false} headerFrom? {...attributes}>
  {children}
</LcSection>
```

- `actions:` Content, or a callable, for the end of the heading row
- `anchor:` Links the heading to the section's id:, for pages readers link into
- `header_from:` (:sm) The breakpoint from which the heading row shows, for content that explains itself on a phone; below it the heading stays for screen readers. nil shows it at every width
- `level:` (2, 1, 3, 4, 5, 6) The heading's level
- `title:` The heading

## lc_section_header

Rails:

```ruby
lc_section_header(as: :header, **attributes, &block)
```

TypeScript:

`LcSectionHeader`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcSectionHeader as="header" {...attributes}>{children}</LcSectionHeader>
```

- As above: `as:`

## lc_heading

Rails:

```ruby
lc_heading(content = nil, level: 2, size: :heading, size_from: nil, tone: :default, typeface: :functional, anchor: false, as: nil, **attributes, &block)
```

TypeScript:

`LcHeading`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcHeading
  level={2}
  size="heading"
  sizeFrom?
  tone="default"
  typeface="functional"
  anchor={false}
  as?
  {...attributes}
>
  {children}
</LcHeading>
```

- `anchor:` true links it to itself (it needs id:); an id links it to an element around it, such as its <section>, which a plain element takes as data-lc-anchor-target to keep sticky chrome off its top edge when the link scrolls to it
- `as:` Sets text in a heading role without making it a heading, such as an amount in a row (:span)
- `level:` (2, 1, 3, 4, 5, 6) Its place in the outline, 1 to 6
- `size:` (:heading, :display, :title, :compact, :subheading) Its look, apart from its level
- `size_from:` (HTML) A look from a breakpoint up, such as { sm: :title } for a heading that grows from sm; the keys are sm, md and lg
- `tone:` (:default, :muted, :primary, :success, :warning, :destructive, :on_primary) Its colour role, as lc_text's tone:; default is the foreground
- `typeface:` (:functional, :expressive, :brand) Functional for everyday headings, expressive for feature titles and brand for the wordmark. Size and heading level stay independent

## lc_text

Rails:

```ruby
lc_text(content = nil, size: :body, tone: :default, as: :p, **attributes, &block)
```

TypeScript:

`LcText`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcText size="body" tone="default" as="p" {...attributes}>{children}</LcText>
```

- `as:` The element, such as :span inside a row
- `size:` (:body, :small, :label, :caption) Its type role
- `tone:` (:default, :muted, :primary, :success, :warning, :destructive, :on_primary) Its colour role. default is --lc-text-ink, which an app sets on the text or around it for an ink of its own, such as an unknown value's. on_primary is for text on the primary fill, a little softer than a heading. A <strong> in muted text keeps the full ink

## lc_prose

Rails:

```ruby
lc_prose(size: :body, tone: :muted, anchors: false, **attributes, &block)
```

TypeScript:

`LcProse`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcProse size="body" tone="muted" anchors={false} {...attributes}>{children}</LcProse>
```

- `anchors:` Links every h2, h3 and h4 with an id to itself, as rendered Markdown's headings do
- `size:` (:body, :large) Its text size: large for an answer or an introduction that reads bigger than a page's body; --lc-reading-size sets any other
- `tone:` (:muted, :default) Its ink: muted, or default for the foreground, with the list markers following --lc-reading-marker

## Examples

Text styles:

Rails:

```erb
<%= lc_stack gap: :inset do %>
  <%= lc_heading "Weekend in Kyoto", level: 2, size: :title %>
  <%= lc_heading "Shared expenses", level: 3, size: :heading %>
  <%= lc_heading "Dinner with friends", level: 4, size: :subheading %>
  <%= lc_text do %>Use <code>lc_stack</code> to keep related content together.<% end %>
  <%= lc_text "Add a receipt or a short note for your group.", size: :small, tone: :muted %>
  <%= lc_text "Updated a few minutes ago", size: :caption, tone: :muted %>
<% end %>
```

TypeScript:

```tsx
<LcStack gap="inset">
  <LcHeading level={2} size="title">Weekend in Kyoto</LcHeading>
  <LcHeading level={3} size="heading">Shared expenses</LcHeading>
  <LcHeading level={4} size="subheading">Dinner with friends</LcHeading>
  <LcText>
    Use <code>lc_stack</code> to keep related content together.
  </LcText>
  <LcText size="small" tone="muted">Add a receipt or a short note for your group.</LcText>
  <LcText size="caption" tone="muted">Updated a few minutes ago</LcText>
</LcStack>
```

Page layouts and heading families:

Rails:

```erb
<%= lc_page layout: :dashboard, as: :div do %>
  <%= lc_stack as: :header, gap: :related do %>
    <%= lc_heading "Fieldnotes", as: :span, typeface: :brand, size: :subheading %>
    <%= lc_heading "Kyoto weekend", level: 2, typeface: :expressive, size: :title %>
  <% end %>
  <%= lc_card do %>
    <%= lc_heading "Expenses", level: 3 %>
    <%= lc_text "¥12,400 shared by three people" %>
  <% end %>
  <%= lc_card do %>
    <%= lc_heading "Receipts", level: 3 %>
    <%= lc_text "One receipt missing for the train to Kyoto" %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcPage layout="dashboard" as="div">
  <LcStack as="header" gap="related">
    <LcHeading as="span" typeface="brand" size="subheading">Fieldnotes</LcHeading>
    <LcHeading level={2} typeface="expressive" size="title">Kyoto weekend</LcHeading>
  </LcStack>
  <LcCard>
    <LcHeading level={3}>Expenses</LcHeading>
    <LcText>¥12,400 shared by three people</LcText>
  </LcCard>
  <LcCard>
    <LcHeading level={3}>Receipts</LcHeading>
    <LcText>One receipt missing for the train to Kyoto</LcText>
  </LcCard>
</LcPage>
```
