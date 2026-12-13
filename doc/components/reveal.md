# Reveal

Content that rises in as it scrolls into view, and the in-view marker behind it for elements of your own.

Online: https://ui.lostcoords.com/components/reveal

## lc_reveal

Rails:

```ruby
lc_reveal(as: :div, once: true, threshold: 0.2, margin: nil, **attributes, &block)
```

- `as:` The element
- `margin:` Grows or shrinks the screen it enters, as a CSS margin such as "0px 0px -10% 0px"
- `once:` (true, false) Stays shown once it has been seen; false hides it again as it leaves
- `threshold:` (HTML) How much of it must be on screen, from 0 to 1

Events: `lc-in-view:enter`, `lc-in-view:leave`

## Examples

Cards that rise in:

Rails:

```erb
<%# Each card rises in as it scrolls into view. Under reduced motion, or without JavaScript, it is simply there. %>
<%= lc_stack class: "w-full" do %>
  <% [ [ "Plan", "Agree on the scope." ], [ "Build", "Ship it in small steps." ], [ "Launch", "Tell the people who asked." ] ].each do |title, text| %>
    <%= lc_reveal do %>
      <%= lc_card do %>
        <%= lc_heading title, level: 3, size: :subheading %>
        <%= lc_text text, tone: :muted %>
      <% end %>
    <% end %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
const steps = [
  ["Plan", "Agree on the scope."],
  ["Build", "Ship it in small steps."],
  ["Launch", "Tell the people who asked."],
]

<LcStack class="w-full">
  {steps.map(([title, text]) => (
    <div class="lc-reveal" data-lc-in-view-watch="" data-lc-in-view-once="" data-lc-in-view-threshold="0.2">
      <LcCard>
        <LcHeading level={3} size="subheading">{title}</LcHeading>
        <LcText tone="muted">{text}</LcText>
      </LcCard>
    </div>
  ))}
</LcStack>
```

The in-view marker on your own element:

Rails:

```erb
<%# Your own element: it carries data-lc-in-view while half of it is on screen, so its loop runs only where someone can see it. %>
<div class="grid w-full place-items-center gap-content" data-lc-in-view-watch data-lc-in-view-threshold="0.5">
  <div class="size-12 rounded-full bg-primary motion-safe:in-data-lc-in-view:animate-bounce"></div>
  <p class="text-sm text-muted-foreground">Bounces while it is on screen</p>
</div>
```

TypeScript:

```tsx
<div
  class="grid w-full place-items-center gap-content"
  data-lc-in-view-watch
  data-lc-in-view-threshold="0.5"
>
  <div class="size-12 rounded-full bg-primary motion-safe:in-data-lc-in-view:animate-bounce" />
  <p class="text-sm text-muted-foreground">Bounces while it is on screen</p>
</div>
```
