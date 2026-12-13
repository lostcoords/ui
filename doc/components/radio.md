# Radio

One choice from a short list.

Online: https://ui.lostcoords.com/components/radio

## lc_radio

Rails:

```ruby
lc_radio(label, name:, value:, checked: false, hint: nil, error: nil, input_attributes: {}, variant: :default, **attributes, &block)
```

TypeScript:

`LcRadio`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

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

Rails:

```ruby
lc_choice_group(legend:, columns: nil, **attributes, &block)
```

TypeScript:

`LcChoiceGroup`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcChoiceGroup({ legend, columns = undefined, ...attributes, children })
```

- `columns:` (2, 3, 4) The choices side by side, 2 to 4 to a row from the sm breakpoint; stacked by default
- `legend:` Names the group; the rest is lc_fieldset's

## Examples

Radio group:

Rails:

```erb
<%= lc_choice_group legend: "Plan", hint: "You can change plans at any time." do %>
  <%= lc_radio "Free", name: "plan", value: "free", checked: true %>
  <%= lc_radio "Team", name: "plan", value: "team", hint: "Shared projects and roles." %>
  <%= lc_radio "Enterprise", name: "plan", value: "enterprise" %>
<% end %>
```

TypeScript:

```tsx
<LcChoiceGroup legend="Plan" hint="You can change plans at any time.">
  <LcRadio label="Free" name="plan" value="free" checked />
  <LcRadio label="Team" name="plan" value="team" hint="Shared projects and roles." />
  <LcRadio label="Enterprise" name="plan" value="enterprise" />
</LcChoiceGroup>
```

Cards in columns:

Rails:

```erb
<%= lc_choice_group legend: "Plan", columns: 2, class: "w-full max-w-xl" do %>
  <%= lc_radio "Free", name: "my-radio-plan", value: "free", hint: "Up to 3 projects.", variant: :card, checked: true %>
  <%= lc_radio "Team", name: "my-radio-plan", value: "team", hint: "Shared projects and roles.", variant: :card %>
<% end %>
```

TypeScript:

```tsx
<LcChoiceGroup legend="Plan" columns={2} class="w-full max-w-xl">
  <LcRadio
  label="Free"
  name="my-radio-plan"
  value="free"
  hint="Up to 3 projects."
  variant="card"
  checked
/>
  <LcRadio
  label="Team"
  name="my-radio-plan"
  value="team"
  hint="Shared projects and roles."
  variant="card"
/>
</LcChoiceGroup>
```
