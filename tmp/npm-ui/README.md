# @lostcoords/ui

The Lost Coords UI kit's CSS, behaviour and icons, for apps that are not Rails. Rails apps use the
`lostcoords-ui` gem, which ships the same sources; both have one version (a gem's `0.26.0.rc1` is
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
| `.` | `js/index.js`, the kit's one import |
| `./css`, `./css/*` | The stylesheet, and each of its files |
| `./controllers/*`, `./helpers/*` | A Stimulus controller, or a module, by name |
| `./icons` | `icons.json`, the Heroicons the kit's `lc_icon` draws |
| `./check/*` | The page and work budgets for Playwright tests |

`@hotwired/stimulus` is a dependency. `@hotwired/turbo-rails` is an optional peer: the kit's entry
and a few helpers use it today. The htmx host (`./hosts/htmx`) and the Turbo host
(`./hosts/turbo`) will be exports once they exist (0.26, workstreams B2 and B12).

`bin/build-npm` in the repository builds the package into `packages/ui/dist/`; the release
publishes that directory.
