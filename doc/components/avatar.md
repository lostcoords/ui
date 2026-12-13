# Avatar

Initials or an image representing a person.

Online: https://ui.lostcoords.com/components/avatar

## lc_avatar

Rails:

```ruby
lc_avatar(name = nil, initials: nil, src: nil, color: nil, size: :md, ring: false, as: :span, image_attributes: {}, **attributes, &block)
```

TypeScript:

`LcAvatar`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcAvatar({
  name,
  initials = undefined,
  src = undefined,
  color = undefined,
  size = "md",
  ring = false,
  as = "span",
  imageAttributes = {},
  ...attributes,
  children,
})
```

- `as:` (:span, :button) button makes the avatar the control, such as a picker's trigger; it needs a name
- `color:` A fixed CSS colour for the fill, with white initials; a light one, or a theme colour that turns light in dark mode, needs its own --lc-avatar-color
- `image_attributes:` Attributes for the photo, such as loading: "lazy"
- `initials:` Sets the initials, which otherwise come from the name
- `ring:` A ring inside the avatar's own footprint, for the current person
- `size:` (:xs, :sm, :md, :lg, :xl, "2xl", HTML) A name, or any step of the spacing scale (7); it sets --lc-avatar-size
- `src:` A photo. The initials and the colour show while it loads and stay if it fails; once it has loaded it paints on the page's own fill and covers them, so a transparent photo shows neither

## lc_avatar_stack

Rails:

```ruby
lc_avatar_stack(size: :md, overlap: :md, label: nil, row_attributes: {}, **attributes, &block)
```

TypeScript:

`LcAvatarStack`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcAvatarStack({
  size = "md",
  overlap = "md",
  label = undefined,
  rowAttributes = {},
  ...attributes,
  children,
})
```

- `label:` Names the group ("Alex, Sam and Jamie")
- `overlap:` (:md, :sm) sm tucks each avatar further under the one before and drops the row's padding, for a stack in a line of text
- `row_attributes:` Attributes for the inner row that overlaps the avatars, such as a controller target
- `size:` (:xs, :sm, :md, :lg, HTML) Pins its avatars to one size: a name or any step of the spacing scale

## lc_avatar_badge

Rails:

```ruby
lc_avatar_badge(icon, label: nil, as: :span, size: nil, **attributes)
```

TypeScript:

`LcAvatarBadge`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcAvatarBadge({ icon, label = undefined, as = "span", size = undefined, ...attributes })
```

- `as:` (:span, :button, :label) span is a mark; button and label are 44px controls, and a label needs for: and shows the ring while the hidden input after it has focus
- `label:` Names it; a control needs one, and a mark without one is hidden
- `size:` (:sm, :md) sm for a mark, md for a control

## Examples

Initials and images:

Rails:

```erb
<%= lc_avatar "Alex Lee" %>
<%= lc_avatar "Sam Kim", size: :lg, ring: true %>
<%= lc_avatar "山田 太郎" %>
<%= lc_avatar "Morgan Kim", color: "#2f6fd6" %>
<%= lc_avatar "Jamie Rivera", initials: "🦊" %>
<%= lc_avatar "Robin Park", color: "#2f6fd6", src: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==" %>
```

TypeScript:

```tsx
<LcAvatar name="Alex Lee" />
<LcAvatar name="Sam Kim" size="lg" ring />
<LcAvatar name="山田 太郎" />
<LcAvatar name="Morgan Kim" color="#2f6fd6" />
<LcAvatar name="Jamie Rivera" initials="🦊" />
<LcAvatar
  name="Robin Park"
  color="#2f6fd6"
  src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg=="
/>
```
