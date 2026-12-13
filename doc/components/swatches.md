# Swatches

Round colour choices, native radios named by their colours.

Online: https://ui.lostcoords.com/components/swatches

## lc_swatches

Rails:

```ruby
lc_swatches(label:, name:, colors:, value: nil, inks: {}, avatar_upload: false, **attributes)
```

TypeScript:

`LcSwatches`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcSwatches({
  label,
  name,
  colors,
  value = undefined,
  inks = {},
  avatarUpload = false,
  ...attributes,
})
```

- `avatar_upload:` Inside an lc_avatar_upload, the chosen colour fills its avatar (lc-avatar-upload#color)
- `colors:` The choices, each a name and its CSS colour; the name is its radio's accessible name
- `inks:` For a colour that needs one, the ink its avatar's initials take, by name
- `label:` Names the group, "Avatar colour"
- `name:` The radios' name
- `value:` The colour that starts chosen

## Keyboard and ARIA

- `ArrowLeft` `ArrowRight` `ArrowUp` `ArrowDown`: Moves to the previous or next colour and chooses it; native radios
- `Tab`: Enters and leaves the group at the chosen colour
- `role=radiogroup`: The group, named by label:

## Examples

Choose a colour:

Rails:

```erb
<%= lc_swatches label: "Label colour", name: "label[color]", value: "#6e7a4f",
      colors: { "Navy" => "#1f3a5f", "Olive" => "#6e7a4f", "Brick" => "#a94e3b", "Plum" => "#7a5d86", "Teal" => "#4f7f78", "Sand" => "#d4a574" } %>
```

TypeScript:

```tsx
<LcSwatches
  label="Label colour"
  name="label[color]"
  value="#6e7a4f"
  colors={{ Navy: "#1f3a5f", Olive: "#6e7a4f", Brick: "#a94e3b", Plum: "#7a5d86", Teal: "#4f7f78", Sand: "#d4a574" }}
/>
```
