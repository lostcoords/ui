# Alert

Inline feedback, warnings and errors.

Online: https://ui.lostcoords.com/components/alert

## lc_alert

Rails:

```ruby
lc_alert(message = nil, title: nil, tone: :default, **attributes, &block)
```

TypeScript:

`LcAlert`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcAlert title? tone="default" {...attributes}>
  {children}
  <LcAlert.Actions />
</LcAlert>
```

- `title:` A bold first line above the message
- `tone:` (:default, :primary, :success, :warning, :destructive) Its colour role and icon: default is a note in the text's own colour; destructive, for an error, is role="alert", announced at once, the others role="status"

Rails:

Parts:

- `alert.actions(**attributes, &block)`

TypeScript:

Parts:

- `<LcAlert.Actions {...attributes}>{children}</LcAlert.Actions>`

## Examples

Error:

Rails:

```erb
<%= lc_alert "That name is already taken.", tone: :destructive %>
```

TypeScript:

```tsx
<LcAlert tone="destructive">That name is already taken.</LcAlert>
```

Success:

Rails:

```erb
<%= lc_alert "Changes saved.", tone: :success %>
```

TypeScript:

```tsx
<LcAlert tone="success">Changes saved.</LcAlert>
```

Title and actions:

Rails:

```erb
<%= lc_alert "Your card was declined. Update the payment method to keep the workspace active.", title: "Payment failed", tone: :destructive do |alert| %>
  <%= alert.actions do %>
    <%= lc_button "Update payment", size: :sm %>
    <%= lc_button "Dismiss", variant: :ghost, size: :sm %>
  <% end %>
<% end %>
```

TypeScript:

```tsx
<LcAlert title="Payment failed" tone="destructive">
  Your card was declined. Update the payment method to keep the workspace active.
  <LcAlert.Actions>
    <LcButton size="sm">Update payment</LcButton>
    <LcButton variant="ghost" size="sm">Dismiss</LcButton>
  </LcAlert.Actions>
</LcAlert>
```
