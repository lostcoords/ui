# Rules

What an app follows, and the check that holds each rule.

## 1. Helper first.

Write an `lc-*` class by hand only on an element no component renders. A stack, disclosure, tab list, dialog and popover are components.

Rails:

A `form.submit` under a plain `form_with` is one. Prefer `lc_form_with`; its `f.submit` takes `variant:`.

TypeScript:

Render a button with `LcButton`, a link as a button with `LcButtonLinkTo`, a form with `LcFormWith`.

Rails:

Held by assert_lc_views. [Components](https://ui.lostcoords.com/components)

TypeScript:

Held by bunx lc-check. [Components](https://ui.lostcoords.com/components)

## 2. Options and variables give the look.

A look is `variant`, a colour role `tone`, a scale `size`, and a state its ARIA name. `class` places the element (width, margin, flex or grid), and spacing uses the kit's named steps (`gap-related`, `p-inset`). State is an attribute, not a class, and focus is the kit's halo. `--lc-*` variables restyle. Don't set properties on `.lc-*` or `data-slot` selectors, and don't reach into a part with an arbitrary variant. When no option fits, ask the kit for one.

Rails:

Held by assert_lc_views. [Theming](https://ui.lostcoords.com/theming)

TypeScript:

Held by bunx lc-check. [Theming](https://ui.lostcoords.com/theming)

## 3. Use only published names.

Use the names in the installed version's contract (`/contract.json`). `--_lc-*` variables are private. A script selects only classes the markup renders.

Rails:

Held by assert_lc_views and assert_lc_contract. [Checks and testing](https://ui.lostcoords.com/testing)

TypeScript:

Held by bunx lc-check. [Checks and testing](https://ui.lostcoords.com/testing)

## 4. Use the kit’s behaviour.

Don't write `data-controller="lc-…"`. A dialog opens with `data-lc-dialog-open="<id>"` or `openDialog` and closes with `data-lc-dialog-close`; code reaches a menu or popover with `panelFor(element)`. Share, clipboard, theme, toasts, autosubmit, in-view, polling and the viewport helper (breakpoints, reduced motion) are the kit's. Set a page up on `lc:arrive` and tear it down on `lc:leave`, not on the host's page events.

TypeScript:

Import these from `@lostcoords/ui/helpers/<name>`.

Rails:

Held by assert_lc_views. [JavaScript](https://ui.lostcoords.com/javascript)

TypeScript:

Held by bunx lc-check. [JavaScript](https://ui.lostcoords.com/javascript)

## 5. Hide with the `hidden` attribute.

Kit controls are `inline-flex`, which overrides the `hidden` class and an inline `display: none`. Hiding at a breakpoint is fine (`hidden sm:inline-flex`).

Rails:

Held by assert_lc_views. [Checks and testing](https://ui.lostcoords.com/testing)

TypeScript:

Held by bunx lc-check. [Checks and testing](https://ui.lostcoords.com/testing)

## 6. Follow the web rules.

From WCAG, the HTML spec and Vercel's Web Interface Guidelines: images with `alt` and dimensions, `<html lang>`, no `loading="lazy"` on the first image, labelled inputs, a label beyond the placeholder, a `type` on every input, `autocomplete` on personal fields, named icon buttons, zoom allowed, paste allowed, no `tabindex` above 0, leave room for focus rings in scroll containers, no `transition-all`, no `unload` listener and no `Cache-Control: no-store` on HTML.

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

## 9. Compose for the task.

Give each action, label, status and surface a job. Review real content at phone and desktop widths, including 320 CSS px, using the installed guide.

Rails:

No check holds it yet. [Interface design](https://ui.lostcoords.com/interface-design)

TypeScript:

No check holds it yet. [Interface design](https://ui.lostcoords.com/interface-design)

Online: https://ui.lostcoords.com/rules
