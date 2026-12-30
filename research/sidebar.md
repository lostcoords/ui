# When a sidebar should give up its space

30 December 2026 · LCUI-240 · [API and example](../doc/components/sidebar.md)

Use Sidebar when hiding one panel should make the neighbouring workspace wider.
Give the app both buttons and the contents of each pane. The shell owns sizing,
focus, the breakpoint and the change of container.

## Two screens that look similar

- Ezu's Review queue in `viewer/index.html`, `viewer/client.ts` (`layoutQueue`)
  and `viewer/styles.css` gives its space back to the variants grid. In Chromium
  the panel measured 258 CSS pixels at 1440. Closing it focused the menu button.
  Opening it again focused the collapse button. At 390 and 320, Escape returned
  focus to the button outside the drawer. Filters, row actions, the footer and
  the Q shortcut belong to that viewer.
- Sagyocafe's `app/views/layouts/_sidebar.html.erb`, `_drawer.html.erb` and
  `map.html.erb` separate navigation from results. The map stays full size when
  results fold. Search stays visible, and the phone layout uses bottom snaps.
  Keep those separate surfaces. For a navigation rail alone, start with Nav list.

## Decisions worth preserving

- Start at 16rem. The workspace recovers that width during a slide using the
  sheet easing and durations. Reduced motion skips the slide. The queue example
  uses a light hover tint, a stronger current fill and the standard press effect.
  Keep row feedback in the example so an app can supply forms or any other content.
- Move one panel into a start-edge Sheet below `md`. Two copies risk duplicate
  IDs and divergent form values. A closed dialog has no scroll box, so save its
  offset before it closes. Wait for the native close event to transfer focus
  on resize. Safari and Firefox still treat the workspace as inert during exit.
- Let a live Nav list keep its selection across the move. A cached page gets a
  new element and restores its original link. Both panes accept keyboard scrolling
  even when their only button is hidden.
- Set `drawer: false` for an inline panel at every width. Revisit the API if a
  second app needs the same behaviour for a different breakpoint or a persistent
  rail. A product-specific shortcut or a different row drawing can stay in the app.

[Browser scenarios](../test/browser/sidebar.spec.js) cover the transition in
both directions, including a selected link in a scrolled queue and a 320 × 568
viewport. Run `bin/browser-test sidebar.spec.js` when changing the handoff.

