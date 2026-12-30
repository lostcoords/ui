# Toast

Brief feedback after an action.

Online: https://ui.lostcoords.com/components/toast

## lc_toast

Rails:

```ruby
lc_toast(message = nil, tone: :default, timeout: nil, dismissible: nil, undo: nil, after_refresh: false, undo_method: :post, undo_params: nil, **attributes, &block)
```

TypeScript:

`LcToast`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcToast
  tone="default"
  timeout?
  dismissible?
  undo?
  afterRefresh={false}
  undoMethod="post"
  undoParams?
  {...attributes}
>
  {children}
  <LcToast.Action />
</LcToast>
```

- `after_refresh:` Holds the toast in a template until the page refresh the same response asks for renders (or 2 seconds, if none comes), so it lands with the change it names; it keeps its place through that refresh's morph. Give it an id: to choose the one it is kept by
- `dismissible:` Adds a close button, which a toast that stays always has
- `timeout:` Milliseconds it stays; by default 5 to 10 seconds by its length, and 0 (until closed) when destructive
- `tone:` (:default, :primary, :success, :warning, :destructive) Its colour role and icon, as on lc_alert; success for an action that went through
- `undo:` A path that reverses the action: an Undo button after the message submits to it through the host. The toast stays 10 seconds and closes only by its buttons
- `undo_method:` (:post, :patch, :put, :delete) The HTTP method of the undo request
- `undo_params:` Parameters the undo request sends, as button_to's params: (a list becomes name[] fields, such as ids: [3, 4])

Rails:

Parts:

- `toast.action(&block)`

TypeScript:

Parts:

- `<LcToast.Action>{children}</LcToast.Action>`

Events: `lc-request:failed`, `lc-toast-region:toggle`, `lc:announce`, `lc:toast`

## lc_toast_region

Rails:

```ruby
lc_toast_region(placement: :bottom_end, mobile_placement: nil, variant: :glass, stack: false, requests: false, **attributes, &block)
```

TypeScript:

`LcToastRegion`, from `@lostcoords/ui/jsx`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition="end"`), and the content is the children.

```tsx
<LcToastRegion
  placement="bottom_end"
  mobilePlacement?
  variant="glass"
  stack={false}
  requests={false}
  {...attributes}
>
  {children}
</LcToastRegion>
```

- `mobile_placement:` (:bottom_end, :bottom_center, :top_end, :top_center) The edge below the sm breakpoint; placement: by default
- `placement:` (:bottom_end, :bottom_center, :top_end, :top_center) The edge toasts stack at
- `requests:` Reports a Turbo request that fails (a toast with Retry, the screen kept as it was), one that outlasts its timeout, an expired session, an answer too large to send, a 429 or a 503 with Retry-After (the toast says how long to wait), an error page that isn't the app's own, and the browser going offline; a frame answered without the frame visits the page it got
- `stack:` With more than one toast, the older ones collapse behind the newest and fan out to the column on hover, on focus within and on a tap, and their clocks wait meanwhile; toasts then no longer replace each other
- `variant:` (:glass, :inverted) The look of every toast it shows, the kit's request toasts too: glass is the frosted pill; inverted is smoked glass, dark on a light page and a raised light step on a dark one, the polarity of a tooltip

## Keyboard and ARIA

- `aria-live`: Its text is read out through the region's live regions as it appears: politely, or assertively for a destructive toast. Its clock stops while it has focus

## Keyboard and ARIA

- `popover`: The region shows in the top layer while it holds toasts, so no dialog or sticky header covers them; while a modal dialog is open it moves inside it
- `aria-live`: Two live regions, polite and assertive, kept on the page so every toast is heard

## Examples

Brief feedback:

Rails:

```erb
<%= lc_toast "Project saved.", tone: :success, timeout: 0 %>
```

TypeScript:

```tsx
<LcToast tone="success" timeout={0}>Project saved.</LcToast>
```
