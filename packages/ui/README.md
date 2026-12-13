# @lostcoords/ui

The Lost Coords UI kit's stylesheet, behaviour and icons, for TypeScript apps with htmx (the
components themselves are `@lostcoords/ui-tsf`). Rails apps use the `lostcoords-ui` gem, which ships the same sources; both have one version (a gem's `0.26.0.rc1` is
`0.26.0-rc.1` here).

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
| `./css`, `./css/*` | The stylesheet, and each of its files |
| `./controllers/*`, `./helpers/*` | A Stimulus controller, or a module, by name |
| `./icons` | `icons.json`, the Heroicons the kit's `lc_icon` draws |
| `./check/*` | The page and work budgets for Playwright tests |

`@hotwired/stimulus` is a dependency. `@hotwired/turbo-rails` and `htmx.org` (4.0.2 or later) are
optional peers: each host takes its library from the page, and the kit depends on neither.

The htmx host starts Stimulus itself (or uses `window.Stimulus`) and loads each controller and
helper the first time its markup is on the page, as a chunk of its own, so the build needs code
splitting (`bun build --splitting`, esbuild's `--splitting`): without it every chunk is inlined and
one bundle holds the whole kit. A module that imports Turbo is left out of the htmx host.

`bin/build npm` in the repository builds the package into `packages/ui/dist/`; the release
publishes that directory.
