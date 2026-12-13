# Alert

Inline feedback, warnings and errors.

Online: https://ui.lostcoords.com/components/alert

## lc_alert

```ruby
lc_alert(message = nil, title: nil, tone: :default, **attributes, &block)
```

TSX: `LcAlert`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcAlert({ message, title = undefined, tone = "default", ...attributes, children })
```

- `title:` A bold first line above the message
- `tone:` (:default, :primary, :success, :warning, :destructive) Its colour role and icon: default is a note in the text's own colour; destructive, for an error, is role="alert", announced at once, the others role="status"

Parts:

- `alert.actions(**attributes, &block)`

## Examples

Error:

```erb
<%= lc_alert "That name is already taken.", tone: :destructive %>
```

```tsx
<LcAlert message="That name is already taken." tone="destructive" />
```

Success:

```erb
<%= lc_alert "Changes saved.", tone: :success %>
```

```tsx
<LcAlert message="Changes saved." tone="success" />
```

Title and actions:

```erb
<%= lc_alert "Your card was declined. Update the payment method to keep the workspace active.", title: "Payment failed", tone: :destructive do |alert| %>
  <%= alert.actions do %>
    <%= lc_button "Update payment", size: :sm %>
    <%= lc_button "Dismiss", variant: :ghost, size: :sm %>
  <% end %>
<% end %>
```

```tsx
<LcAlert
  message="Your card was declined. Update the payment method to keep the workspace active."
  title="Payment failed"
  tone="destructive"
>
  {(alert) => (
    <>
      {alert.actions(
        {},
        <>
          <LcButton size="sm">Update payment</LcButton>
          <LcButton variant="ghost" size="sm">Dismiss</LcButton>
        </>,
      )}
    </>
  )}
</LcAlert>
```
