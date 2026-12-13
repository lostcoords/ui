# Avatar upload

A person's photo: pick or drop one, crop it in the avatar's shape, and upload the crop.

Online: https://ui.lostcoords.com/components/avatar_upload

## lc_avatar_upload

Rails:

```ruby
lc_avatar_upload(name:, person: nil, src: nil, initials: nil, color: nil, avatar_attributes: {}, trigger: :button, label: "Choose Photo", remove: nil, remove_confirm: nil, initials_from: nil, accept: "image/*", crop_size: 512, rotate: false, size: :xl, error: nil, disabled: false, input_attributes: {}, **attributes, &block)
```

TypeScript:

`LcAvatarUpload`, from `@lostcoords/ui/html` (`@lostcoords/ui-tsf` on tsf). Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
LcAvatarUpload({
  name,
  person = undefined,
  src = undefined,
  initials = undefined,
  color = undefined,
  avatarAttributes = {},
  trigger = "button",
  label = "Choose Photo",
  remove = undefined,
  removeConfirm = undefined,
  initialsFrom = undefined,
  accept = "image/*",
  cropSize = 512,
  rotate = false,
  size = "xl",
  error = undefined,
  disabled = false,
  inputAttributes = {},
  ...attributes,
  children,
})
```

- `accept:` The file types it takes
- `avatar_attributes:` Attributes for the avatar, such as a style that sets --lc-avatar-color for a light colour
- `color:` The avatar's fill under the initials, as on lc_avatar, such as the member's colour
- `crop_size:` (HTML) The width and height of the cropped image it uploads, in pixels; a smaller photo is never scaled up
- `disabled:` Disables picking and removing
- `error:` As on lc_field; marks the input invalid
- `initials:` The avatar's initials, which otherwise come from person:, as on lc_avatar
- `initials_from:` The id of a text field, such as the name field, whose value the initials follow as it is typed
- `input_attributes:` Attributes for the file input, such as direct_upload: true
- `label:` The text of the button that picks a photo, which names the file input
- `name:` The file input's name, such as "user[avatar]"; form.avatar_upload passes the attribute's
- `person:` The name the avatar stands for: its initials and its accessible name
- `remove:` The name of a checkbox that asks the server to remove the photo, such as "user[remove_avatar]"; shown while there is one
- `remove_confirm:` A question the icon's menu's Remove asks first, in the kit's confirm dialog, such as "Remove your photo?"
- `rotate:` Adds quarter turns and a straighten slider to the crop
- `size:` (:xs, :sm, :md, :lg, :xl, "2xl", HTML) The avatar's size, as on lc_avatar
- `src:` The photo it has now
- `trigger:` (:button, :icon, false) button: a button beside the avatar picks a photo, and one removes it; icon: a camera icon on the avatar's corner, named by label:, picks one, and opens a menu of Change and Remove while there is a photo and remove:; false: no trigger, for your own <label for> the input or an element inside with data-action="lc-avatar-upload#choose"

Events: `lc-avatar-upload:change`, `lc-avatar-upload:initials`

## Keyboard and ARIA

- `ArrowLeft` `ArrowRight` `ArrowUp` `ArrowDown`: On the photo, moves it as a drag would
- `Shift+ArrowLeft` `Shift+ArrowRight` `Shift+ArrowUp` `Shift+ArrowDown`: Moves the photo five times as far
- `+` `-`: Zooms in or out
- `0`: Shows the whole photo again, upright
- `Escape`: Closes the crop dialog and keeps the photo the field had
- `<dialog>`: The crop dialog, a modal dialog
- `role=application`: The photo in the crop dialog, named and described by its keys, so a screen reader passes the keys to it
- `aria-invalid`: On the file input while the field has errors, with aria-describedby naming them
- `role=status`: Reads out what went wrong with a photo

## Examples

Pick, crop and preview:

Rails:

```erb
<%= lc_avatar_upload name: "user[avatar]", person: "Alex Lee", input_attributes: { id: "my-avatar_upload-avatar" } %>
```

TypeScript:

```tsx
<LcAvatarUpload
  name="user[avatar]"
  person="Alex Lee"
  inputAttributes={{ id: "my-avatar_upload-avatar" }}
/>
```
