# @lostcoords/ui

The Lost Coords UI kit's stylesheet, behaviour, icons and TSX components, for TypeScript apps with htmx and for Astro
(`@lostcoords/ui/jsx` is the components). Rails apps use the `lostcoords-ui` gem, which ships the same sources; both have one version (a gem's `0.26.0.rc1` is
`0.26.0-rc.1` here).

```tsx
// The markup: JSX components for any string JSX runtime (classic pragma `h`, as the package's own files use)
import { LcButton, LcDialog } from "@lostcoords/ui/jsx"
import { connectHost, connectLocale } from "@lostcoords/ui/jsx"
import { ja } from "@lostcoords/ui/locales"           // the kit's text, a pack per locale; an override spreads one

// Once, in the server's setup. Both take a getter the kit calls at render time, on every use and never cached, so it may
// read the request being rendered (an AsyncLocalStorage) and two renders at once never share. Keep these calls on tsf versions without App plugin support.
connectLocale(() => request.locale)
connectHost(() => ({ path: request.path, query: request.query, catalogPath: "/emoji/catalog.json" }))

<LcButton variant="secondary" iconPosition="end" icon="plus">Add</LcButton>
<LcDialog id="d" title="Delete?">Sure?<LcDialog.Footer><LcDialog.Close label="Keep it" /></LcDialog.Footer></LcDialog>
```

```js
import "@lostcoords/ui"                              // the document-level behaviours
import { Application } from "@hotwired/stimulus"
import LcDialogController from "@lostcoords/ui/controllers/lc_dialog_controller"
import { announce } from "@lostcoords/ui/helpers/announce"
```

```css
@import "@lostcoords/ui/css";                        /* with Tailwind CSS 4 */
```

| Export | What |
| --- | --- |
| `.`, `./hosts/turbo` | `js/index.js`, the Turbo host: the kit's one import in Rails |
| `./hosts/htmx` | `js/htmx.js`, the htmx host: import `htmx.org` first, then this |
| `./astro` | The Astro 6 and 7 integration for rendering the kit's JSX components in `.astro` templates |
| `./tsf` | For tsf versions with App plugins, `lostcoordsUi({ host, packs })` connects request settings, app assets, translations and live validation |
| `./css`, `./css/*` | The stylesheet, and each of its files |
| `./controllers/*`, `./helpers/*` | A Stimulus controller, or a module, by name |
| `./brands` | [Brand marks](icons/BRANDS.md) for languages, frameworks, AI assistants and coding tools |
| `./icons` | `icons.json`, the Heroicons the kit's `lc_icon` draws |
| `./check/*` | The page and work budgets for Playwright tests |
| `./jsx`, `./jsx-runtime` | The TSX components (and the htmx events' server side: `toastEvent`, `opensDialog`, `closesDialog`, `toastOob`); `jsx-runtime` is the automatic runtime for `jsxImportSource: "@lostcoords/ui"` |

For Astro, add `lostcoordsUi()` from `@lostcoords/ui/astro` to your Astro config's `integrations`.
The kit renders HTML on the server or at build time. Use the default slot for rendered Astro
markup and pass structured component parts through the `children` prop. Put
`htmx.org` and `@lostcoords/ui/hosts/htmx` in a processed layout script for interactions.
See the [Astro installation example](https://github.com/lostcoords/ui#astro-with-htmx).

### The Html marker

The kit's JSX output and another runtime's meet through one public contract: an object that has a property keyed by the
registered symbol `Symbol.for("lostcoords.html")` (exported as `SAFE`) whose value is a string is HTML to write as it is.
The kit's `Html` has it, the kit's runtime inserts any such child unescaped, and a runtime that honours it (tsf's `Html` does)
inserts the kit's components' output without wrapping them. Nothing without the symbol is ever treated as safe: a value that
came from JSON, or a plain object with a `value` string, is not, and a registered symbol cannot come out of JSON. The name is
in `bin/contract-check`'s surface.

`@hotwired/stimulus` is a dependency. `@hotwired/turbo-rails` and `htmx.org` (4.0.2 or later) are
optional peers: each host takes its library from the page, and the kit depends on neither.

The htmx host starts Stimulus itself (or uses `window.Stimulus`) and loads each controller and
helper the first time its markup is on the page, as a chunk of its own, so the build needs code
splitting (`bun build --splitting`, esbuild's `--splitting`): without it every chunk is inlined and
one bundle holds the whole kit. A module that imports Turbo is left out of the htmx host.

`bin/build npm` in the repository builds the package into `packages/ui/dist/`; the release
publishes that directory.
