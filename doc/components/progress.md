# Progress and meter

How far a task has got, and a measurement within a range, on the browser's own elements.

Online: https://ui.lostcoords.com/components/progress

## lc_progress

Rails:

```ruby
lc_progress(label:, value: nil, max: 100, value_text: nil, tone: :default, size: :md, hide_label: false, label_attributes: {}, bar_attributes: {}, **attributes)
```

TypeScript:

`LcProgress`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcProgress({
  label,
  value = undefined,
  max = 100,
  valueText = undefined,
  tone = "default",
  size = "md",
  hideLabel = false,
  labelAttributes = {},
  barAttributes = {},
  ...attributes,
})
```

- `bar_attributes:` Attributes of the <progress>
- `hide_label:` Shows no label above the bar, which a screen reader still names by it, for a bar whose name its surroundings show
- `label:` Names the bar, above it, and to a screen reader
- `label_attributes:` Attributes of the label
- `max:` (HTML) The value when it is done
- `size:` (:md, :sm, :lg) The bar's thickness
- `tone:` (:default, :success, :warning, :destructive) The fill's colour role
- `value:` (HTML) How far it has got; nil is indeterminate, for work whose length is unknown
- `value_text:` What the value reads, beside the label and to a screen reader, such as "3 of 10 lessons"; the percentage by default, false for none

## lc_meter

Rails:

```ruby
lc_meter(label:, value:, min: 0, max: 100, low: nil, high: nil, optimum: nil, value_text: nil, size: :md, hide_label: false, label_attributes: {}, bar_attributes: {}, **attributes)
```

TypeScript:

`LcMeter`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcMeter({
  label,
  value,
  min = 0,
  max = 100,
  low = undefined,
  high = undefined,
  optimum = undefined,
  valueText = undefined,
  size = "md",
  hideLabel = false,
  labelAttributes = {},
  barAttributes = {},
  ...attributes,
})
```

- `bar_attributes:` Attributes of the <meter>
- `hide_label:` Shows no label above the gauge, which a screen reader still names by it, for a gauge whose name its surroundings show
- `high:` (HTML) Values from it are high
- `label:` Names the gauge, above it, and to a screen reader
- `low:` (HTML) Values up to it are low
- `max:` (HTML) The highest value
- `min:` (HTML) The lowest value
- `optimum:` (HTML) The best value: in the low, middle or high range. With low:, high: or optimum: the fill is success in the best range, warning next to it and destructive beyond
- `value:` (HTML) The measurement
- `value_text:` What the value reads, beside the label and to a screen reader, such as "¥82,000 of ¥100,000"; the percentage by default, false for none
- As above: `label_attributes:`, `size:`

## Examples

Progress and tones:

Rails:

```erb
<div class="flex w-full max-w-sm flex-col gap-5">
  <%= lc_progress label: "Uploading photos", value: 40 %>
  <%= lc_progress label: "Backup", value: 100, tone: :success, value_text: "Done" %>
  <%= lc_progress label: "Storage", value: 92, tone: :warning, size: :sm %>
  <%= lc_progress label: "Import", value: 18, tone: :destructive, value_text: "Stopped at 18%" %>
  <%# hide_label: a row that shows its own name; a screen reader still hears "Uploading kyoto.jpg". %>
  <div class="flex flex-col gap-1">
    <%= lc_text "kyoto.jpg", size: :small %>
    <%= lc_progress label: "Uploading kyoto.jpg", value: 64, size: :sm, hide_label: true %>
  </div>
</div>
```

TypeScript:

```tsx
<div class="flex w-full max-w-sm flex-col gap-5">
  <LcProgress label="Uploading photos" value={40} />
  <LcProgress label="Backup" value={100} tone="success" valueText="Done" />
  <LcProgress label="Storage" value={92} tone="warning" size="sm" />
  <LcProgress label="Import" value={18} tone="destructive" valueText="Stopped at 18%" />
  <div class="flex flex-col gap-1">
    <LcText size="small">kyoto.jpg</LcText>
    <LcProgress label="Uploading kyoto.jpg" value={64} size="sm" hideLabel />
  </div>
</div>
```
