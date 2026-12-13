# Stepper

Where a person is in a sequence of steps, and a form split into steps that checks each one before the next.

Online: https://ui.lostcoords.com/components/stepper

## lc_stepper

Rails:

```ruby
lc_stepper(label:, step: nil, value: nil, **attributes, &block)
```

TypeScript:

`LcStepper`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcStepper({ label, step = undefined, value = undefined, ...attributes, children })
```

- `label:` Names the list, such as "Sign-up progress"
- `step:` (HTML; only `lc_stepper`) The step the person is on, by its index from 0; the steps before it are done. Or pass value:
- `value:` (only `lc_stepper`) The step the person is on, by its value or title, in place of step:

Events: `lc-form-steps:change`, `lc-form-steps:left`, `lc-form-steps:shown`

## lc_form_steps

Rails:

```ruby
lc_form_steps(id:, label:, step: nil, submit: nil, back_label: "Back", next_label: "Next", **attributes, &block)
```

TypeScript:

`LcFormSteps`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcFormSteps({
  id,
  label,
  step = undefined,
  submit = undefined,
  backLabel = "Back",
  nextLabel = "Next",
  ...attributes,
  children,
})
```

- `back_label:` The Back button's text
- `id:` The id each step's fieldset id starts from ("<id>-1"), which the URL's hash names
- `label:` Names the stepper above the steps
- `next_label:` The Next button's text
- `step:` (HTML) The index of the step the form opens on, from 0, such as the step a failed submit's errors are in; without one it opens on the step the URL's hash names, or on the first step with an invalid field, or the first
- `submit:` The text of a submit button at the end of the last step; leave it out to put your own in the last step

## Keyboard and ARIA

- `Enter`: In a field, presses the step's data-lc-step-enter button; without one, on a step before the last, goes to the next step instead of submitting the form
- `aria-current`: step, on the step shown in the stepper

## Examples

Steps done, current and upcoming:

Rails:

```erb
<%= lc_stepper label: "Order progress", step: 2, class: "w-full max-w-lg" do |stepper| %>
  <%= stepper.step "Cart", href: "#my-stepper" %>
  <%= stepper.step "Shipping", href: "#my-stepper" %>
  <%= stepper.step "Payment" %>
  <%= stepper.step "Review" %>
<% end %>
```

TypeScript:

```tsx
<LcStepper label="Order progress" step={2} class="w-full max-w-lg">
  <LcStepper.Step title="Cart" href="#my-stepper" />
  <LcStepper.Step title="Shipping" href="#my-stepper" />
  <LcStepper.Step title="Payment" />
  <LcStepper.Step title="Review" />
</LcStepper>
```
