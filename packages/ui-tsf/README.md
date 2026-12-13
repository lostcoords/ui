# @lostcoords/ui-tsf

The Lost Coords UI kit as [tsf](https://github.com/lostcoords/tsf) components. Each component wraps the
kit's TypeScript markup core (`@lostcoords/ui/html`), which writes the same HTML as the Rails helper,
so a helper `lc_button_link_to` is `<LcButtonLinkTo>`. It has the same version as `@lostcoords/ui`.

```tsx
import { LcButton, LcDialog, opensDialog, toastEvent } from "@lostcoords/ui-tsf"

<LcButton variant="secondary" iconPosition="end" icon="plus">Add</LcButton>
```

- Options are camelCase props (`iconPosition` for `icon_position`); attributes (`class`, `aria-label`,
  `data-*`, `hx-*`) pass through. An unknown prop raises with the option it was meant to be.
- A compound component's children are a function of its builder:
  `<LcDialog id="d" title="Delete">{(dialog) => dialog.close({ ... })}</LcDialog>`.
- `connectFrameworkText(frameworkText)` makes the kit's text follow tsf's locale; `uiMessages` is that
  text, to spread into tsf's locales as `ui`.
- `toastEvent({ message, tone, timeout })` is the detail of `lc:toast` (`ctx.htmx.trigger(TOAST_EVENT, ...)`);
  `toastOob(<LcToast ...>)` sends a toast beside a response's main fragment; `opensDialog(id)` and
  `closesDialog()` are the attributes of a button that opens or closes a dialog.
- `generated/components.ts` is written by `bun packages/ui-tsf/generate.ts` from the core's exports;
  rerun it when the core gains a component.
