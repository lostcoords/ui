# Collapsible

Content that expands in place.

Online: https://ui.lostcoords.com/components/collapsible

## lc_collapsible

```ruby
lc_collapsible(title: nil, open: false, variant: :card, indicator: :marker, indicator_position: :end, summary_attributes: {}, group: nil, **attributes, &block)
```

- `group:` Names an accordion: of the collapsibles that share a group, one is open at a time (the <details name>)
- `indicator:` (:marker, :chevron, :none) marker is the browser's triangle; chevron a chevron that turns, at the row's end with a title; none, for a summary that shows its state itself
- `indicator_position:` (:end, :start) Which end of the summary the chevron sits at: end, turning down to up, or start, before the title, pointing along the line and turning down as it opens
- `open:` Starts open
- `summary_attributes:` Attributes for the <summary>, such as a class that lays it out
- `title:` The summary; or a summary part renders your own
- `variant:` (:card, :plain) card sits on a card's surface; plain drops it, for a collapsible inside a card or a list

## Keyboard and ARIA

Pattern: [Disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/)
- `<details>`: A native <details> and <summary>: the browser says whether it is open, and Enter or Space on the summary opens and closes it
- `name`: With group:, the collapsibles share a <details name> and are an accordion: opening one closes the other

## Examples

Expandable content:

```erb
<%= lc_collapsible class: "w-full", title: "Can I use my own colors?" do %>
  <p class="text-sm text-muted-foreground">Yes. Override the default theme values in your application stylesheet.</p>
<% end %>
```

A chevron before the title:

```erb
<%# The chevron points along the line while shut and turns down as it opens. %>
<%= lc_collapsible title: "Jisho, 3 meanings", variant: :plain, indicator: :chevron, indicator_position: :start, open: true, class: "w-full max-w-80" do %>
  <p class="text-sm text-muted-foreground">To study; to learn; to pursue knowledge.</p>
<% end %>
```
