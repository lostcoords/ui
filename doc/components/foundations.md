# Foundations

Typography, spacing and reading rhythm shared by every app.

Online: https://ui.lostcoords.com/components/foundations

## lc_stack

```ruby
lc_stack(gap: :content, as: :div, **attributes, &block)
```

- `as:` The element, such as :section, :ul or :form, for layout that carries meaning
- `gap:` (:tight, :related, :heading, :content, :inset, :section) The space between its children

## lc_inline

```ruby
lc_inline(gap: :related, as: :div, **attributes, &block)
```

- `as:` The element
- As above: `gap:`

## lc_container

```ruby
lc_container(size: :page, as: :div, **attributes, &block)
```

- `size:` (:page, :reading, :form) page pads its sides with the gutter or the safe-area inset, whichever is wider; reading and form are narrower measures
- As above: `as:`

## lc_split

```ruby
lc_split(aside: :md, as: :div, **attributes, &block)
```

- `aside:` (:sm, :md, :lg) The aside's width from lg: 16rem, 20rem or 24rem
- As above: `as:`

## lc_columns

```ruby
lc_columns(count: 2, as: :div, **attributes, &block)
```

- `count:` (2, 3) 2 from lg, or 3 from xl (2 from md)
- As above: `as:`

## lc_section

```ruby
lc_section(title:, level: 2, actions: nil, anchor: false, header_from: nil, **attributes, &block)
```

- `actions:` Content, or a callable, for the end of the heading row
- `anchor:` Links the heading to the section's id:, for pages readers link into
- `header_from:` (:sm) The breakpoint from which the heading row shows, for content that explains itself on a phone; below it the heading stays for screen readers. nil shows it at every width
- `level:` (2, 1, 3, 4, 5, 6) The heading's level
- `title:` The heading

## lc_section_header

```ruby
lc_section_header(as: :header, **attributes, &block)
```

- As above: `as:`

## lc_heading

```ruby
lc_heading(content = nil, level: 2, size: :heading, anchor: false, as: nil, **attributes, &block)
```

- `anchor:` true links it to itself (it needs id:); an id links it to an element around it, such as its <section>
- `as:` Sets text in a heading role without making it a heading, such as an amount in a row (:span)
- `level:` (2, 1, 3, 4, 5, 6) Its place in the outline, 1 to 6
- `size:` (:heading, :display, :title, :subheading) Its look, apart from its level

## lc_text

```ruby
lc_text(content = nil, size: :body, tone: :default, as: :p, **attributes, &block)
```

- `as:` The element, such as :span inside a row
- `size:` (:body, :small, :label, :caption, :eyebrow) Its type role
- `tone:` (:default, :muted, :primary, :success, :warning, :destructive) Its colour role

## lc_prose

```ruby
lc_prose(anchors: false, **attributes, &block)
```

- `anchors:` Links every h2, h3 and h4 with an id to itself, as rendered Markdown's headings do

## Examples

Text styles:

```erb
<div class="grid gap-5">
  <%= lc_heading "Weekend in Kyoto", level: 2, size: :title %>
  <%= lc_heading "Shared expenses", level: 3, size: :heading %>
  <%= lc_heading "Dinner with friends", level: 4, size: :subheading %>
  <%= lc_text do %>Use <code>lc_stack</code> to keep related content together.<% end %>
  <%= lc_text "Add a receipt or a short note for your group.", size: :small, tone: :muted %>
  <%= lc_text "Updated a few minutes ago", size: :caption, tone: :muted %>
</div>
```
