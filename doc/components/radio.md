# Radio

One choice from a short list.

Online: https://ui.lostcoords.com/components/radio

## lc_radio

```ruby
lc_radio(label, name:, value:, checked: false, hint: nil, error: nil, input_attributes: {}, variant: :default, **attributes, &block)
```

TSX: `LcRadio`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcRadio({
  label,
  name,
  value,
  checked = false,
  hint = undefined,
  error = undefined,
  inputAttributes = {},
  variant = "default",
  ...attributes,
  children,
})
```

- `checked:` Starts checked
- `error:` As hint:, and marks the control invalid
- `hint:` A line under the label that describes the control
- `input_attributes:` Attributes for the <input> beyond its id, aria: and its own (disabled:, required:, form:), which reach it as keywords, such as its data:; class: and the rest place the label
- `name:` The input's name
- `value:` The input's value
- `variant:` (:default, :card) As on lc_checkbox

## lc_choice_group

```ruby
lc_choice_group(legend:, **attributes, &block)
```

TSX: `LcChoiceGroup`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcChoiceGroup({ legend, ...attributes, children })
```

- `legend:` Names the group; the rest is lc_fieldset's

## Examples

Radio group:

```erb
<%= lc_choice_group legend: "Plan", hint: "You can change plans at any time." do %>
  <%= lc_radio "Free", name: "plan", value: "free", checked: true %>
  <%= lc_radio "Team", name: "plan", value: "team", hint: "Shared projects and roles." %>
  <%= lc_radio "Enterprise", name: "plan", value: "enterprise" %>
<% end %>
```

```tsx
<LcChoiceGroup legend="Plan" hint="You can change plans at any time.">
  <LcRadio label="Free" name="plan" value="free" checked />
  <LcRadio label="Team" name="plan" value="team" hint="Shared projects and roles." />
  <LcRadio label="Enterprise" name="plan" value="enterprise" />
</LcChoiceGroup>
```

Cards:

```erb
<%= lc_choice_group legend: "Plan", class: "w-full max-w-md" do %>
  <%= lc_radio "Free", name: "my-radio-plan", value: "free", hint: "Up to 3 projects.", variant: :card %>
  <%= lc_radio "Team", name: "my-radio-plan", value: "team", hint: "Shared projects and roles.", variant: :card, checked: true do %>
    <%= lc_text "$12 per member, per month", size: :caption, tone: :muted %>
  <% end %>
  <%= lc_radio "Enterprise", name: "my-radio-plan", value: "enterprise", hint: "SSO and audit logs.", variant: :card %>
<% end %>
```

```tsx
<LcChoiceGroup legend="Plan" class="w-full max-w-md">
  <LcRadio label="Free" name="my-radio-plan" value="free" hint="Up to 3 projects." variant="card" />
  <LcRadio
    label="Team"
    name="my-radio-plan"
    value="team"
    hint="Shared projects and roles."
    variant="card"
    checked
  >
    <LcText size="caption" tone="muted">$12 per member, per month</LcText>
  </LcRadio>
  <LcRadio
  label="Enterprise"
  name="my-radio-plan"
  value="enterprise"
  hint="SSO and audit logs."
  variant="card"
/>
</LcChoiceGroup>
```
