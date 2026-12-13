# Separator

A line between content, across or down, with an optional label.

Online: https://ui.lostcoords.com/components/separator

## lc_separator

Rails:

```ruby
lc_separator(label = nil, orientation: :horizontal, tone: :default, decorative: false, **attributes)
```

TypeScript:

`LcSeparator`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcSeparator({
  label,
  orientation = "horizontal",
  tone = "default",
  decorative = false,
  ...attributes,
})
```

- `decorative:` Only draws the line, which assistive technology skips; by default it is a separator a screen reader announces
- `orientation:` (:horizontal, :vertical) A line across the row, or a line between items in a row
- `tone:` (:default, :primary, :success, :warning, :destructive) Its colour role: the line and its label in the tone's ink, such as primary above what's new

## Examples

Across, with a label:

Rails:

```erb
<div class="flex w-full max-w-80 flex-col gap-content text-sm">
  <p>Sign in with a passkey</p>
  <%= lc_separator "or" %>
  <p>Get a sign-in link by email</p>
  <%= lc_separator %>
  <p class="text-muted-foreground">New here? Create an account.</p>
</div>
```

TypeScript:

```tsx
<div class="flex w-full max-w-80 flex-col gap-content text-sm">
  <p>Sign in with a passkey</p>
  <LcSeparator label="or" />
  <p>Get a sign-in link by email</p>
  <LcSeparator />
  <p class="text-muted-foreground">New here? Create an account.</p>
</div>
```

Between links in a row:

Rails:

```erb
<nav aria-label="Footer" class="flex items-center gap-related text-sm">
  <%= lc_link "Docs", "#docs" %>
  <%= lc_separator orientation: :vertical, decorative: true %>
  <%= lc_link "Blog", "#blog" %>
  <%= lc_separator orientation: :vertical, decorative: true %>
  <%= lc_link "Changelog", "#changelog" %>
</nav>
```

TypeScript:

```tsx
<nav aria-label="Footer" class="flex items-center gap-related text-sm">
  <LcLink url="#docs">Docs</LcLink>
  <LcSeparator orientation="vertical" decorative />
  <LcLink url="#blog">Blog</LcLink>
  <LcSeparator orientation="vertical" decorative />
  <LcLink url="#changelog">Changelog</LcLink>
</nav>
```

Tinted with a tone:

Rails:

```erb
<div class="flex w-full max-w-80 flex-col gap-content text-sm">
  <p>Ren: Is the 9:40 train still on?</p>
  <%= lc_separator "New", tone: :primary %>
  <p>Aiko: Yes, platform 3.</p>
  <%= lc_separator "Cancelled", tone: :destructive, decorative: true %>
  <p class="text-muted-foreground">The 10:10 to Nara</p>
</div>
```

TypeScript:

```tsx
<div class="flex w-full max-w-80 flex-col gap-content text-sm">
  <p>Ren: Is the 9:40 train still on?</p>
  <LcSeparator label="New" tone="primary" />
  <p>Aiko: Yes, platform 3.</p>
  <LcSeparator label="Cancelled" tone="destructive" decorative />
  <p class="text-muted-foreground">The 10:10 to Nara</p>
</div>
```
