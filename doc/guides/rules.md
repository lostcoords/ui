# Rules

What an app follows, and the check that holds each rule.

## 1. Design the screen first.

Choose the layout for the task. Compose HTML, CSS and kit controls freely. Layout helpers are optional.

Rails:

Prefer `lc_form_with` and `f.submit variant:` over plain `form_with`.

TypeScript:

Use `LcButton`, `LcButtonLinkTo` and `LcFormWith` for their semantics and states.

Rails:

Held by assert_lc_views. [Components](https://ui.lostcoords.com/components)

TypeScript:

Held by bunx lc-check. [Components](https://ui.lostcoords.com/components)

## 2. Style public surfaces.

Start with options and ARIA states. Style the documented root with utilities, app classes or `--lc-*` variables. Preserve focus, contrast, touch targets and state feedback. Avoid internal selectors and descendant variants.

Rails:

Held by assert_lc_views. [Theming](https://ui.lostcoords.com/theming)

TypeScript:

Held by bunx lc-check. [Theming](https://ui.lostcoords.com/theming)

## 3. Use only published names.

Follow the installed `/contract.json`. `--_lc-*` variables are private. Select only rendered classes.

Rails:

Held by assert_lc_views and assert_lc_contract. [Checks and testing](https://ui.lostcoords.com/testing)

TypeScript:

Held by bunx lc-check. [Checks and testing](https://ui.lostcoords.com/testing)

## 4. Use the kit’s behaviour.

Don't write `data-controller="lc-…"`. A dialog opens with `data-lc-dialog-open="<id>"` or `openDialog` and closes with `data-lc-dialog-close`; code reaches a menu or popover with `panelFor(element)`. Share, clipboard, theme, toasts, autosubmit, in-view, polling and the viewport helper (breakpoints, reduced motion) are the kit's. Use `lc:arrive` for visits and `lc:leave` for cleanup.

TypeScript:

Import these from `@lostcoords/ui/helpers/<name>`.

Rails:

Held by assert_lc_views. [JavaScript](https://ui.lostcoords.com/javascript)

TypeScript:

Held by bunx lc-check. [JavaScript](https://ui.lostcoords.com/javascript)

## 5. Hide with the `hidden` attribute.

Controls use `inline-flex`. Reserve the `hidden` class for breakpoints (`hidden sm:inline-flex`).

Rails:

Held by assert_lc_views. [Checks and testing](https://ui.lostcoords.com/testing)

TypeScript:

Held by bunx lc-check. [Checks and testing](https://ui.lostcoords.com/testing)

## 6. Follow the web rules.

Check for images with `alt` and dimensions, `<html lang>`, no `loading="lazy"` on the first image, labelled inputs, a label beyond the placeholder, a `type` on every input, `autocomplete` on personal fields, named icon buttons, zoom allowed, paste allowed, no `tabindex` above 0, leave room for focus rings in scroll containers, no `transition-all`, no `unload` listener and no `Cache-Control: no-store` on HTML.

Rails:

Held by assert_lc_views. [Checks and testing](https://ui.lostcoords.com/testing)

TypeScript:

Held by bunx lc-check. [Checks and testing](https://ui.lostcoords.com/testing)

## 7. Keep pages fast.

Give taps feedback within 100 ms. Keep navigation prompt and pages steady. Check cold-load budgets and key interactions.

Rails:

Held by assert_lc_stylesheet and assert_lc_page. [Fast pages](https://ui.lostcoords.com/fast-pages)

TypeScript:

Held by bunx lc-check and assertPage. [Fast pages](https://ui.lostcoords.com/fast-pages)

## 8. Keep motion to the guide.

A hover or press fill is instant in and fades out. Use the kit’s duration and easing tokens. Under reduced motion, settle movement immediately.

Rails:

Held by assert_lc_motion and assert_lc_views. [Motion](https://ui.lostcoords.com/motion)

TypeScript:

Held by bunx lc-check. [Motion](https://ui.lostcoords.com/motion)

## 9. Review the whole screen.

Preserve working patterns and brand. Use beige, cream or display serifs only for a product reason. Lead with names. Skip category eyebrows. Title sheets with the record. Group related facts with spacing and alignment. Add dividers where groups blur together or a row is hard to follow. Use tinted panels sparingly. Keep actions stable. Test full screens early with hard data. Compare before and after on desktop and phones, including 320 CSS px wide by 568 tall. Check visible actions, nested Escape, focus return and recovery.

Rails:

No check holds it yet. [Interface design](https://ui.lostcoords.com/interface-design)

TypeScript:

No check holds it yet. [Interface design](https://ui.lostcoords.com/interface-design)

Online: https://ui.lostcoords.com/rules
