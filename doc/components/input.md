# Input

Native single-line input.

Online: https://ui.lostcoords.com/components/input

## lc_input

Rails:

```ruby
lc_input(name: nil, value: nil, type: :text, size: :md, variant: :outline, numeric: nil, icon: nil, leading: nil, trailing: nil, format: nil, char_count: false, focus_on_load: nil, input_attributes: {}, **attributes)
```

TypeScript:

`LcInput`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcInput({
  name = undefined,
  value = undefined,
  type = "text",
  size = "md",
  variant = "outline",
  numeric = undefined,
  icon = undefined,
  leading = undefined,
  trailing = undefined,
  format = undefined,
  charCount = false,
  focusOnLoad = undefined,
  inputAttributes = {},
  ...attributes,
})
```

- `char_count:` Shows how many characters it holds under the field, out of its maxlength: when it has one, and describes the field to a screen reader as it takes focus. The counter's span takes class: and the rest in place of the input
- `focus_on_load:` (true, :initial) Focuses it as the page arrives, but not on a phone or tablet, where the keyboard would open on every page, which the autofocus attribute does; :initial only when the browser loaded the page, not for a Turbo visit
- `format:` (:short, :medium, :long, :full) Writes a date or time field's value out under it in the page's locale (I18n.locale) as it changes, as Intl.DateTimeFormat's dateStyle: long is 2026年12月10日 in Japanese
- `icon:` A leading Heroicon
- `input_attributes:` Attributes for the <input> beyond its id, aria: and its own (placeholder:, autocomplete:, required:), which reach it as keywords, such as its data:. class: and the rest land on the outer element: the input, or the span around it with icon:, leading:, trailing: or format:
- `leading:` Text or markup inside the field's start, such as a currency symbol
- `name:` The form field's name
- `numeric:` (:integer, :decimal) A number typed as text with the digit keyboard, so nothing spins, scrolls or rounds it
- `size:` (:sm, :md, :lg) Height and padding
- `trailing:` Text or markup inside the field's end, such as a unit or a clear button
- `type:` (:text, :search, :email, :password, :tel, :url, :number, :date, :time, "datetime-local", :month, :week, :otp) The input type, with its keyboard and autofill defaults; otp is a one-time code in even, spaced digits
- `value:` Its value; a Date or Time is written the way type: :date, :time, :datetime-local, :month or :week reads it, and so are min: and max:
- `variant:` (:outline, :filled, :plain) outline; filled is a pill with no edge, for search in a picker or sheet; plain is text alone, for a row that draws the focus ring

## Keyboard and ARIA

- `aria-describedby`: With format:, names the <output> under the field that writes the date out in the page's language

## Examples

Sizes:

Rails:

```erb
<%= lc_input name: "title", placeholder: "Small", size: :sm, class: "max-w-sm", aria: { label: "Small input" } %>
<%= lc_input name: "title", placeholder: "Default", class: "max-w-sm", aria: { label: "Default input" } %>
<%= lc_input name: "title", placeholder: "Large", size: :lg, class: "max-w-sm", aria: { label: "Large input" } %>
```

TypeScript:

```tsx
<LcInput name="title" placeholder="Small" size="sm" class="max-w-sm" aria-label="Small input" />
<LcInput name="title" placeholder="Default" class="max-w-sm" aria-label="Default input" />
<LcInput name="title" placeholder="Large" size="lg" class="max-w-sm" aria-label="Large input" />
```
