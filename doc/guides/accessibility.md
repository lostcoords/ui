# Accessibility

What the kit does for keyboards and screen readers, and what stays with your app.

## What the kit does

- Components render native elements. A dialog is a `<dialog>` opened with `showModal()`, so the page behind it is inert.
- Each [component page](https://ui.lostcoords.com/components) lists the keys and ARIA roles of its component. `Escape` closes a dialog or a menu and puts focus back on what opened it.
- A button with a request in flight stays focusable and `aria-disabled`, so a second press does nothing.
- A change a screen reader wouldn't notice can be announced. On Rails, use `turbo_stream.lc_announce`. On TypeScript, send the `lc:announce` event in an `HX-Trigger` header.
- Motion follows the device's reduced-motion setting. `data-motion="reduced"` on `<html>` does the same for your app (see [Motion](https://ui.lostcoords.com/motion#reduced)).

## What stays with your app

The kit can't write your labels, alt text or headings. A check enforces the web rules for them: an image needs `alt`, an input a label and a `type`, an icon-only button a name, and zoom and paste stay allowed. No `tabindex` goes above 0.

Rails:

```ruby
assert_lc_checks(root: Rails.root)
```

TypeScript:

```shell
bunx lc-check
```

The [Rules](https://ui.lostcoords.com/rules) page lists the rest.

Online: https://ui.lostcoords.com/accessibility
