# Switch

An on or off setting that submits like a checkbox.

Online: https://ui.lostcoords.com/components/switch

## lc_switch

Rails:

```ruby
lc_switch(label, name: nil, value: "1", checked: false, unchecked_value: "0", hint: nil, error: nil, input_attributes: {}, bare: false, **attributes)
```

TypeScript:

`LcSwitch`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcSwitch label name? value="1" checked={false} uncheckedValue="0" hint? error? inputAttributes={{}} bare={false} {...attributes} />
```

- `bare:` Renders only the <input role="switch">, for a row that is already the label, such as lc_list_row as: :label; label is nil, and class: and the rest land on the input, which the row's text names. No hint: or error:
- `checked:` Starts checked
- `error:` As hint:, and marks the control invalid
- `hint:` A line under the label that describes the control
- `input_attributes:` Attributes for the <input> beyond its id, aria: and its own (disabled:, required:, form:), which reach it as keywords, such as its data:; class: and the rest place the label
- `name:` The input's name
- `unchecked_value:` Submitted while unchecked, as Rails' check_box does; nil omits it
- `value:` The input's value

## Examples

Switches:

Rails:

```erb
<%= lc_stack gap: :related do %>
  <%= lc_switch "Public project", name: "project[public]", checked: true %>
  <%= lc_switch "Allow comments", name: "project[comments]", hint: "Members can comment on pages." %>
<% end %>
```

TypeScript:

```tsx
<LcStack gap="related">
  <LcSwitch label="Public project" name="project[public]" checked />
  <LcSwitch label="Allow comments" name="project[comments]" hint="Members can comment on pages." />
</LcStack>
```

Keep the time when a reminder is off:

Rails:

```erb
<%= lc_form_with url: "#", gap: :content, class: "w-full max-w-sm", data: { controller: "reminder", action: "input->reminder#preview reset->reminder#reset submit->reminder#save" } do %>
  <%= lc_switch "Daily reminder", name: "daily", checked: true, unchecked_value: nil %>
  <div data-reminder-target="schedule">
    <%= lc_field label: "Time", id: "my-switch-time", required: true do |field| %>
      <%= lc_input name: "time", type: :time, value: "09:00", **field %>
    <% end %>
  </div>
  <p data-reminder-target="summary" class="text-sm text-muted-foreground">Remind me at 09:00</p>
  <div class="flex flex-wrap gap-related">
    <%= lc_button "Save", type: :submit %>
    <%= lc_button "Reset", type: :reset, variant: :secondary %>
  </div>
<% end %>
```

TypeScript:

```tsx
<LcFormWith
  url="#"
  gap="content"
  class="w-full max-w-sm"
  data-controller="reminder"
  data-action="input->reminder#preview reset->reminder#reset submit->reminder#save"
>
  <LcSwitch label="Daily reminder" name="daily" checked uncheckedValue={null} />
  <div data-reminder-target="schedule">
    <LcField label="Time" id="my-switch-time" required>
      {(field) => (
        <LcInput name="time" type="time" value="09:00" {...field} />
      )}
    </LcField>
  </div>
  <p data-reminder-target="summary" class="text-sm text-muted-foreground">Remind me at 09:00</p>
  <div class="flex flex-wrap gap-related">
    <LcButton type="submit">Save</LcButton>
    <LcButton type="reset" variant="secondary">Reset</LcButton>
  </div>
</LcFormWith>
```

reminder_controller.js:

```js
import { Controller } from "@hotwired/stimulus"

// This demo previews the fields a server would receive. Only schedule a reminder if daily is set.
export default class extends Controller {
  static targets = ["schedule", "summary"]

  connect() {
    this.preview()
  }

  reset(event) {
    // A native reset button can run microtasks before the browser restores default values.
    setTimeout(() => {
      if (!event.defaultPrevented && this.element.isConnected) this.preview()
    })
  }

  preview() {
    const { daily, time } = this.element.elements
    time.disabled = !daily.checked
    this.scheduleTarget.hidden = !daily.checked
    this.summaryTarget.textContent = daily.checked
      ? time.value
        ? `Remind me at ${time.value}`
        : "Choose a time"
      : "Daily reminder off"
  }

  save(event) {
    event.preventDefault()
    const fields = new FormData(this.element)
    this.summaryTarget.textContent = fields.has("daily")
      ? `Saved reminder for ${fields.get("time")}`
      : "Saved with reminders off"
  }
}
```
