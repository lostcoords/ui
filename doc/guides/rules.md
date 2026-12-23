# Rules

What an app follows, and the check that holds each rule.

## 1. Helper first.

Use helpers for components, including stacks, tabs and dialogs. Handwrite component classes only where no helper fits.

Rails:

Prefer `lc_form_with` and `f.submit variant:` over plain `form_with`.

TypeScript:

Render a button with `LcButton`, a link as a button with `LcButtonLinkTo`, a form with `LcFormWith`.

Rails:

Held by assert_lc_views. [Components](https://ui.lostcoords.com/components)

TypeScript:

Held by bunx lc-check. [Components](https://ui.lostcoords.com/components)

## 2. Options and variables give the look.

Use `variant`, `tone`, `size`, ARIA state and the kit focus halo. Use `class` for placement, named spacing (`gap-related`, `p-inset`) and published utilities like `lc-feedback-quiet`. Restyle via `--lc-*`. Never restyle `.lc-*` or `data-slot` selectors or reach into parts via arbitrary variants. Request missing options.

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

Don't write `data-controller="lc-…"`. A dialog opens with `data-lc-dialog-open="<id>"` or `openDialog` and closes with `data-lc-dialog-close`; code reaches a menu or popover with `panelFor(element)`. Share, clipboard, theme, toasts, autosubmit, in-view, polling and the viewport helper (breakpoints, reduced motion) are the kit's. Set a page up on `lc:arrive` and tear it down on `lc:leave`, not on the host's page events.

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

## 9. Design for cohesion.

Capture the screen before edits. Open a sibling and an adjacent step. Reuse their layout, type and interactions. Design new screens together. Compare before and after on desktop and phones, including 320 CSS px. Check balance and inspect peers at 100%. Fix, recapture and show the pair. Explain exceptions and propose shared fixes.

Rails:

No check holds it yet. [Interface design](https://ui.lostcoords.com/interface-design)

TypeScript:

No check holds it yet. [Interface design](https://ui.lostcoords.com/interface-design)

Online: https://ui.lostcoords.com/rules
