# Checks and testing

The kit ships checks for your app's own tests, for the version you have installed. They fail when an upgrade removes a name you use, when a view wires or restyles the kit by hand, and when you pass an option the kit doesn't take. Each failure names the file and line and what to write instead.

Rails:

## One test, one allowlist

Rails only

`assert_lc_checks(root: Rails.root)` runs the contract, views, stylesheet, components, motion and agents checks, so a check the kit adds reaches your app on upgrade. What your app accepts lives in one place, `config.lostcoords_ui.allow`, which every check and its rake task reads. A key is the check, a colon and the key the finding prints in its `(allow: "…")` hint, and each takes a reason. A warning is acknowledged the same way, and stops printing. An entry no finding needs any more fails, in every check, so the list can only shrink.

```ruby
# test/lib/ui_checks_test.rb: contract, views, stylesheet, components, motion and agents
require "test_helper"
require "lostcoords/ui/test/checks_assertions"

class UiChecksTest < ActiveSupport::TestCase
  include Lostcoords::Ui::Test::ChecksAssertions

  test("the app keeps to the kit") { assert_lc_checks(root: Rails.root) }
end
```

```ruby
# config/application.rb: what the checks accept, each key as the finding prints it
# (its "allow:" hint), with the reason it stays.
config.lostcoords_ui.allow = {
  "contract:lc-own-thing" => "a class of the app's own that shares the prefix",
  "views:app/views/x.html.erb:kit_class" => "why it may stay",
  "views:app/javascript/share.js:rebuilt:navigator.share" => "shares a PNG it draws after the press",
  "stylesheet:::selection" => "the selection colour has to name every element",
  "motion:linear:.progress-bar" => "it fills at a constant rate"
}
```

TypeScript:

One test, one allowlist is Rails only: lc-check runs every check and reads its allowlist from lc-check.config.ts. Check your views.

## Check what you use from the kit

Rails:

The kit's contract lists every name an app may hook into: classes, variants, part slots, `--lc-*` variables, `data-lc-*` attributes, controllers and events, the fixed ids of the dialogs it renders once (`lc-hotkeys`), and the JavaScript modules an app may import with the names each exports. It is published at [/contract.json](https://ui.lostcoords.com/contract.json). `assert_lc_contract` reads your `app/` folder and fails on each `lc-*` class, variable, attribute or event that the installed version doesn't list, with the file and line.

```ruby
# test/lib/ui_contract_test.rb
require "test_helper"
require "lostcoords/ui/test/contract_assertions"

class UiContractTest < ActiveSupport::TestCase
  include Lostcoords::Ui::Test::ContractAssertions

  test "the app uses only what lostcoords-ui publishes" do
    assert_lc_contract(root: Rails.root)
  end
end
```

`"contract:name"` in the allowlist names your app's own names that start with `lc-`. A name stays in the contract until a breaking release removes it: the next minor while the version is 0.x, as `~> 0.29.0` reads it, and the next major from 1.0. Each release keeps its contract in `test/contracts/<version>.json`, and the kit's `bin/contract-check` fails when a name one of them published is gone without that bump. `CHANGELOG.md`'s Upgrade checklist says what replaced each removed name.

TypeScript:

`bunx lc-check` fails on each `lc-*` class, variable, attribute or event that the installed version's [contract](https://ui.lostcoords.com/contract.json) doesn't list, with the file and line. Your own names that start with `lc-` go in `own` in `lc-check.config.ts`.

## Check your views

Rails:

`assert_lc_views` reads your `app/` folder (views, helpers, scripts and stylesheets) for the kit's rules and the general web rules, and fails with one line per finding: the file and line, the rule and what to write instead. It reads ERB as Ruby, so a call that spans lines or passes `**options` counts. Every name it judges by, the classes each helper renders and the options it takes, comes from the installed kit, so a renamed option changes what it says.

```ruby
# test/lib/ui_views_test.rb
require "test_helper"
require "lostcoords/ui/test/view_assertions"

class UiViewsTest < ActiveSupport::TestCase
  include Lostcoords::Ui::Test::ViewAssertions

  test "the app uses the kit as it asks" do
    assert_lc_views(root: Rails.root, own: %w[lc-own-thing])
  end
end

# config/application.rb: what it accepts, with the reason
config.lostcoords_ui.allow = {
  "views:app/views/maps/_pin.html.erb:restyle" => "the pin sits on a map tile the kit doesn't draw"
}
```

| Rule | What it finds |
| --- | --- |
| `kit_class` | 1. Helper first: a hand-written kit class |
| `hand_rolled_stack` | 1. A hand-rolled stack is lc_stack |
| `hand_built_widget` | 1. A hand-built widget a component renders |
| `look_class` | 2. Options give the look, class: places it |
| `spacing_step` | 2. Spacing is a named step of the kit's, not a number |
| `state_class` | 2. State is an attribute, not a class |
| `focus_restated` | 2. Focus is the kit's halo: don't restate or remove its outline |
| `restyle` | 2. Restyle through variables |
| `restated_token` | 2. A variable the kit already sets to that value is not restated |
| `wrapped_data` | 2. data: places the outer element; input_attributes: reaches the control |
| `unpublished` | 3. Only published names |
| `private_variable` | 3. --_lc-* is private |
| `stale_selector` | 3. A script selects a class no markup renders |
| `hand_wired` | 4. The kit wires its own behaviour |
| `rebuilt` | 4. The kit already has this behaviour |
| `own_viewport` | 4. Read a breakpoint and reduced motion from the kit's viewport helper |
| `page_event` | 4. A page's lifecycle is lc:arrive and lc:leave, not the host's own events |
| `hidden_class` | 5. Hide with the hidden attribute |
| `morph_without_id` | 8. A row that animates through a morph has an id, so the morph can tell which row was added or removed |
| `img_alt` | An image without alt |
| `img_size` | An image without dimensions |
| `html_lang` | <html> has no lang |
| `lazy_priority` | loading=lazy with fetchpriority=high |
| `unlabelled` | A form control without a label |
| `placeholder_label` | A placeholder as the only label |
| `input_type` | An input without type |
| `autocomplete` | A personal field without autocomplete |
| `unnamed_icon` | An icon-only button or link without a name |
| `viewport_zoom` | A viewport that stops zooming |
| `paste_blocked` | Paste blocked |
| `tabindex` | tabindex above 0 |
| `focus_clearance` | A clipping container can cut off keyboard focus |
| `transition_all` | transition: all |
| `unload` | An unload listener |
| `no_store` | Cache-Control: no-store on a page |

`spacing_step` prints its replacement, so `lostcoords_ui:fix` applies it: `gap-3` becomes `gap-heading` on the line the finding names. It lists the changes and writes nothing until `WRITE=1`. Your allowlist applies. A class built from parts is left for you. `hand_rolled_stack` has no fixer, as its replacement changes the element's tags. `lc_stack` is flex, so a grid child's `justify-self-*` becomes `self-*`. The TypeScript check has no fixer.

```shell
bin/rails "lostcoords_ui:fix[spacing_step]"          # lists each change, writes nothing
WRITE=1 bin/rails "lostcoords_ui:fix[spacing_step]"  # saves them
```

The allowlist's `"views:"` keys are `"views:path:rule"`, `"views:path:rule:token"` (the class, attribute or name the finding quotes in backticks, such as `"views:app/views/a.html.erb:wrapped_data:unit_target"`, which an edit above it doesn't move), `"views:path:line:rule"` (the path may be a glob) or a Regexp, each with the reason the finding may stay. A key that is none of these raises, naming the forms. An entry no finding needs any more is a finding itself, so the list can only shrink. `own:` names your app's own classes that start with `lc-`, with the `"contract:"` entries, `rules:` picks the rules to check, and `exclude:` takes globs of files to leave out. A rebuilt behaviour (`rebuilt`: a share button, a clipboard write, an IntersectionObserver of your own) is a warning, printed and never failed, since one can be on purpose; put its key in the allowlist to acknowledge it and it stops printing, or `warnings: false` hides them all. A plain Ruby script reads the same findings from `Lostcoords::Ui::ViewCheck.new(root: Dir.pwd).findings`.

TypeScript:

`bunx lc-check` reads your `.tsx` files, scripts and stylesheets for the kit's rules and the general web rules. It prints one line per finding, with the file and line, the rule and what to write instead, and exits with 1 when any fails. Each `<LcButton>` is read as the helper it is, so the options come from the installed kit. From a test, `checkViews` does the same.

```tsx
// test/views.test.ts
import { expect, test } from "bun:test"
import { checkViews, failures } from "@lostcoords/ui/check"

test("the views follow the kit's rules", () => {
  expect(failures(checkViews({ root: "." }))).toEqual([])
})
```

A finding prints the `allow` key that accepts it. Put the key in `lc-check.config.ts` with the reason it may stay. An entry no finding needs any more is a finding itself, so the list can only shrink.

```tsx
// lc-check.config.ts
export default {
  allow: { "app/views/map.tsx:kit_class": "the map's marker is drawn by hand" },
}
```

## Check your stylesheet

Rails:

The kit's stylesheet test ships with the gem. Add it to your app's tests, and it builds `app/assets/tailwind/application.css` as `bin/rails tailwindcss:build` does and fails with one line for each rule that makes Chromium restyle the page, with its fix. It leaves out the kit's own layers and Tailwind's preflight. Pass `path:` to read a stylesheet you have already built.

```ruby
# test/lib/ui_stylesheet_test.rb
require "test_helper"
require "lostcoords/ui/test/stylesheet_assertions"

class UiStylesheetTest < ActiveSupport::TestCase
  include Lostcoords::Ui::Test::StylesheetAssertions

  test "no rule in the app's stylesheet restyles the whole page" do
    assert_lc_stylesheet(root: Rails.root)
  end
end
```

`bin/rails lostcoords_ui:check_stylesheet` prints the same findings and exits with an error when there are any, for a script or a CI step. Set `STYLESHEET=app/assets/builds/tailwind.css` to read a built stylesheet. A rule that has to stay goes in the allowlist (`"stylesheet:"` and the selector) with its reason; the test and the task both read it.

```ruby
# config/application.rb: stylesheet: and each selector, as it reads in the built stylesheet,
# with why it stays.
config.lostcoords_ui.allow = {
  "stylesheet:::selection" => "the selection colour has to name every element"
}
```

A script in plain Ruby, such as a `bin/house-rules` that boots no Rails app, runs the same check with `StylesheetCheck.for_app`. With no app booted, it builds a copy of `application.css` whose paths are absolute and whose import of the kit's generated file names the kit's stylesheet, so it writes nothing into the app. the allowlist is the `allow:` you pass.

```ruby
# bin/house-rules: plain Ruby, no Rails app booted. It builds a copy of the entry and writes
# nothing into the app.
require "bundler/setup"
require "lostcoords/ui/stylesheet_check"

allow = { "::selection" => "the selection colour has to name every element" }
findings = Lostcoords::Ui::StylesheetCheck.for_app(root: Dir.pwd, allow:).findings
abort findings.join("\n") if findings.any?
```

`assert_lc_motion` reads the same stylesheet for motion that breaks the [Motion guide](https://ui.lostcoords.com/motion): a duration over 400 ms, a hover fill that fades in, `linear` or `ease-in` on the wrong motion, a keyframe that moves outside `no-preference`, a forced 1 ms reset and a guessed `max-height`. Each finding names its fix and its `"motion:"` allowlist key.

The [Performance guide](https://ui.lostcoords.com/performance#check-your-app) explains each finding and its fix.

TypeScript:

The same `bunx lc-check` reads your `.css` files. It fails on a rule that sets properties on a kit component or its parts, on a `--lc-*` variable set to the kit's own value, and on `transition: all`. Each finding names its fix, and a rule that has to stay goes in `allow` with its reason.

Rails:

## Only the components you render

Rails only

An app that imports only the stylesheets of the components it renders (`config.lostcoords_ui.components`, see [Installation](https://ui.lostcoords.com/installation#styles)) keeps the list whole with `assert_lc_components`. It fails with each stylesheet your source asks for that the list leaves out, and the helper that brings it in.

```ruby
# test/lib/ui_stylesheet_test.rb, with Lostcoords::Ui::Test::StylesheetAssertions included
test("the stylesheet holds every component the app renders") { assert_lc_components(root: Rails.root) }
```

TypeScript:

Only the components you render is Rails only: a TypeScript app imports the whole stylesheet, so no list can fall behind.

## Page budgets

Use a fresh Chromium context, a fixed viewport and representative fixtures. Pass the full navigation to the assertion when you enable resource budgets so it can observe redirects from the first request. Turbo and htmx visits keep the first document's timings.

For a `/places` listing with twenty cards, start with empty `resources` and read the totals. If scripts use 82,000 bytes and images use 136,000, try caps of 90,000 and 150,000 in CI.

Rails:

```javascript
// e2e/pages.spec.mjs, for Playwright Test in Chromium
import { execFileSync } from "node:child_process"
import { test } from "@playwright/test"

const gem = execFileSync("bundle", ["info", "--path", "lostcoords-ui"]).toString().trim()
const { assertPage } = await import(`${gem}/lib/lostcoords/ui/test/page_budget.mjs`)

test("the places page stays light", async ({ page }) => {
  await assertPage(page, {
    navigate: () => page.goto("/places"),
    htmlBytes: 60_000,
    elements: 1_200,
    controllers: 10,
    resources: { scripts: 90_000, images: 150_000 },
  })
})
```

```ruby
# test/system/page_budget_test.rb, for Capybara with capybara-playwright-driver
require "application_system_test_case"
require "lostcoords/ui/test/page_assertions"

class PageBudgetTest < ApplicationSystemTestCase
  include Lostcoords::Ui::Test::PageAssertions

  test "the places page stays light" do
    assert_lc_page html_bytes: 60_000, elements: 1_200, controllers: 10,
      resources: { scripts: 90_000, images: 150_000 } do
      visit places_path
    end
  end
end
```

TypeScript:

```tsx
// e2e/pages.spec.ts, for Playwright Test in Chromium
import { test } from "@playwright/test"
import { assertPage } from "@lostcoords/ui/testing"

test("the places page stays light", async ({ page }) => {
  await assertPage(page, {
    navigate: () => page.goto("/places"),
    htmlBytes: 60_000,
    elements: 1_200,
    controllers: 10,
    resources: { scripts: 90_000, images: 150_000 },
  })
})
```

- **htmlBytes, html_bytes**: The HTML as the server sent it, before compression. 100,000 by default.
- **resources**: Optional byte limits by resource type. Pass a hash or object with any of `scripts`, `stylesheets`, `images`, `fonts` and `other`. An empty hash or object reports `bytes` and `requests` for each type plus the excluded `crossOriginRequests` count, without setting limits.
- **elements**: Elements in the loaded document. 1,400 by default.
- **controllers**: Stimulus controllers the page names in `data-controller`. 50 by default.
- **cls**: The layout shift score while the page loaded, to three decimals. 0 by default.
- **longTasks, long_tasks**: Tasks of 50 ms or more while the page loaded. 0 by default. The only measure that depends on the machine: set it where your tests run.
- **back**: Nothing keeps Back from a cache: no `turbo-cache-control` `no-cache`, no `unload` listener, no `Cache-Control: no-store` on the HTML. Playwright's Chromium never restores from the bfcache, so this checks what keeps a page out of it.
- **largestImage, largest_image**: The largest image in the first screen, if it covers a tenth of it, has `fetchpriority="high"` and no `loading="lazy"`.
- **work**: The page work budget: `true`, `false`, or its options (`newNode`, `atRest`, `animating`).

`resources` sums encoded response bodies in the top document's HTTP(S) Resource Timing entries. The assertion reads them after the navigation callback and Playwright's network-idle wait. Await an app-specific ready marker inside the callback when the page starts delayed requests that belong in the budget. Cross-origin redirect chains count under `crossOriginRequests` and contribute zero bytes. Unidentified request origins fail the check.

Resource counts are timing entries, including cached bodies. A reused preload counts once if Chromium records one entry. The main document has its own decoded `htmlBytes` measure. Frame and worker startup resources count when they appear in the top document's timeline. Requests made inside frames and workers have separate timelines. The browser's type and response MIME type determine the category when available. Preload hints and filename extensions fill gaps, and unclassified entries count under `other`.

If Resource Timing loses entries, enlarge the buffer before navigation with `page.addInitScript(() => performance.setResourceTimingBufferSize(1_000))`.

Set a budget to `null` or `nil` to skip it. The assertion returns its measurements and names what drove each budget failure.

```text
Over the page budget on http://127.0.0.1:3000/places:
- the HTML is 491,208 bytes, over the budget of 60,000; <ul id='places'> holds 94% of it in 60 children
- images loaded 158,402 bytes across 12 requests, over the budget of 150,000: /photos/harbour.webp (95,742 bytes), /photos/station.webp (18,645 bytes), /photos/garden.webp (13,386 bytes)
```

### Set limits for a Rails deploy

Build the app with its normal production asset pipeline and start an isolated instance with seeded test data and test configuration. Point Playwright's `baseURL` at the deployment compression layer. This example uses Thruster for a Rails app that deploys with it.

```shell
RAILS_ENV=production SECRET_KEY_BASE_DUMMY=1 bin/rails assets:precompile
RAILS_ENV=production THRUSTER_HTTP_PORT=4100 bundle exec thrust bin/rails server

# From a second shell, check the route and a digested script URL.
curl -fsS -D - -o /dev/null -H 'Accept-Encoding: gzip' http://127.0.0.1:4100/places
```

Check `Content-Encoding` on the route and its assets. Give each run a fresh context and set locale, viewport, device pixel ratio, fixtures and authentication before the first visit. Run with `resources: {}` several times and set limits above the observed range. An in-process system-test server may serve identity responses. For gzip or Brotli comparisons, use the deployment compression layer.

Compare `htmlBytes` with the decoded document and `resources` with the matching encoded bodies in a production Chromium audit. Match the route state, encoding and capture cutoff. Use a separate network capture for total cold-load transfer, including the main document, other origins, frames and workers. Use the browser's request dependency chain to assess [web.dev's 170 KB guideline](https://web.dev/articles/performance-budgets-101#establish_a_baseline) for compressed, minified critical-path resources.

The [Fast pages guide](https://ui.lostcoords.com/fast-pages) says what each measure means to the person using the page, and how to bring it down.

## Work budgets

The kit's work budgets ship with the gem and the package, for your own pages. `assertPageWork` adds a node to the page in five ways and fails when one restyles more than 10 elements (the probe that hides and shows an element counts only what it restyles past that element and its contents: a failure reads "restyled N elements past its own M"), then watches 30 frames and fails when the page restyles while nothing animates. `assertWork` runs what you pass it and fails when scripts force more layouts than `layouts:` (0 by default), or when a restyle reaches more elements than `restyled:`. Both read Chromium's trace, so they count work, not time, and give the same answer on any machine. `assertPage` runs them as part of a page's budgets ([Fast pages guide](https://ui.lostcoords.com/fast-pages#page-budgets)).

A page whose script animates it itself, such as a Lottie, a canvas or a `requestAnimationFrame` loop that writes styles, restyles in every frame, which no CSS animation accounts for. Pass `animating:` a selector for it (`assertPageWork(page, { animating: "#hero-lottie" })`, `assert_lc_page_work(animating: "#hero-lottie")`, or inside `work:` of a page budget): its visible elements and everything inside them count as animating, as the page's CSS animations do. `assertWork` and `assert_lc_work` take it too, and allow a restyle that many elements past `restyled:`. A selector that names nothing on screen counts nothing, so the budget fails as before.

A forced layout is the kit's when the script that read the layout runs through the kit's modules, and your app's when it runs through any other script of the page. Layouts that only Turbo or Stimulus force count for neither. A failure names the read and what made the work due: an inline style or attribute a script wrote, or a `:has()` an element matched.

```text
Over the work budget on http://127.0.0.1:3000/groups/1:
- the page at rest restyled in 30 of 30 frames, over the budget of 5, up to 1677 elements at once: <body class='antialiased'>: Inline CSS style declaration was mutated, by the app's tick (controllers/clock_controller.js:12)
- forced 1 layout, over the budget of 0:
  - the app's measure (controllers/filter_controller.js:31) read the layout after <main id='main'>: Inline CSS style declaration was mutated, by the app's measure (controllers/filter_controller.js:30)
```

With Playwright Test, import them from `@lostcoords/ui/testing`, or in a Rails app from the installed gem. They use only the page you give them.

Rails:

```javascript
// e2e/work.spec.mjs, for Playwright Test in Chromium
import { execFileSync } from "node:child_process"
import { test } from "@playwright/test"

const gem = execFileSync("bundle", ["info", "--path", "lostcoords-ui"]).toString().trim()
const { assertPageWork, assertWork } = await import(`${gem}/lib/lostcoords/ui/test/work_budget.mjs`)

test("the group page stays at rest, and filtering forces no layout", async ({ page }) => {
  await page.goto("/groups/1")
  await assertPageWork(page)
  await assertWork(page, async () => {
    await page.getByRole("button", { name: "Filter" }).click()
    await page.getByText("3 expenses").waitFor()
  }, { layouts: 0, restyled: 50 })
})
```

TypeScript:

```tsx
// e2e/work.spec.ts, for Playwright Test in Chromium
import { test } from "@playwright/test"
import { assertPageWork, assertWork } from "@lostcoords/ui/testing"

test("the group page stays at rest, and filtering forces no layout", async ({ page }) => {
  await page.goto("/groups/1")
  await assertPageWork(page)
  await assertWork(page, async () => {
    await page.getByRole("button", { name: "Filter" }).click()
    await page.getByText("3 expenses").waitFor()
  }, { layouts: 0, restyled: 50 })
})
```

Rails:

With Capybara and `capybara-playwright-driver`, include the Ruby assertions, which run the same checks. In WebKit or Firefox they skip the test, so keep budgets in tests of their own. Selenium can't read Chromium's trace. If your system tests use Selenium, put the budgets in a Playwright suite.

```ruby
# test/system/work_budget_test.rb, for Capybara with capybara-playwright-driver
require "application_system_test_case"
require "lostcoords/ui/test/work_assertions"

class WorkBudgetTest < ApplicationSystemTestCase
  include Lostcoords::Ui::Test::WorkAssertions

  test "the group page stays at rest, and filtering forces no layout" do
    visit group_path(groups(:trip))
    assert_lc_page_work
    assert_lc_work(layouts: 0, restyled: 50) do
      click_on "Filter"
      assert_text "3 expenses"
    end
  end
end
```

`traceWork(page, action)` (`lc_trace_work { … }` in Rails) returns the restyles and layouts an action caused, for checks of your own.

## Focus rings

After a Tab or arrow key and any opening animation, call `await assertFocusRing(page)` from `@lostcoords/ui/testing` or `assert_lc_focus_ring` from Rails’ `Lostcoords::Ui::Test::LayoutAssertions`. The check leaves focus in place. It needs a rendered outline on the control, an ancestor or a label. Pass `target` with a CSS selector for a separate ring owner.

To scan a form, open it in a fresh test, press Tab, then call `await assertFocusRing(page, { scope: "#editor" })` or `assert_lc_focus_ring(scope: "#editor")`. This moves focus and scrolls through descendants, checking the outlines they draw. It fails if none are found. Exercise menus, dialogs and content loaded later in their open states.

To follow the keyboard path, call `await assertTabWalk(page)` or `assert_lc_tab_walk`. Run it on a fresh screen, then separately with a dialog open. Pass `scope` to exercise one region. Check menus and fields that use arrow keys with `assertFocusRing` after the relevant key.

Failures identify a missing outline, a clipping edge or a covering element. The check samples the outline for overlaps with siblings and sticky bars. Inspect fades, shadows, rounded corners and transparent layers visually.

Use `lc-scroll-x` or `lc-scroll-y` in a padded parent. Each borrows space from the gutter on all sides so content stays aligned. Flex and grid children get a gap for the outline unless you set your own. Allow at least one spacing step for the outline and, on touch screens, half the difference between the target and small control sizes (6px by default). Use `lc-scroll-room` if you already set overflow. On a flush edge with no gutter, use `focus-visible:lc-focus-ring-inset` on the control instead. The `focus_clearance` warning flags raw CSS scrollers and clipping control groups for review.

## Screen layout

After content settles, call `await assertScreenLayout(page)` or `assert_lc_screen_layout`. It checks the visible document or open modal for horizontal overflow, clipped text and nested scroll areas without keyboard access. Intentional ellipses and line clamps are allowed. Pass `scope` with a CSS selector to check one region.

Test long translations at 320px and on a desktop. Use a touch device profile to include button and choice target sizes and spacing. Pass `touch: true` to measure the current layout regardless of pointer type. This option does not simulate a touch device.

## Shared layout

Visit two sibling pages at the same viewport size and scroll position. By default, the check compares the left, right and top edges of `.lc-page > header`. For a custom frame, pass `anchors` with the edges to compare, such as `{ "main": ["left", "right"], "h1": ["top"] }` in Playwright or `{ "main" => %w[left right], "h1" => %w[top] }` in Rails. For example, a longer title may wrap while its top and left edges stay put. Each CSS selector must match exactly one visible element on both pages.

The check waits for fonts on both pages. Wait for any dynamic content before starting and again inside the navigation callback. Choose any of `left`, `right`, `top` and `bottom`. The default `tolerance` is one CSS pixel per edge. A failure names both URLs and shows how far the edge moved.

```typescript
import { assertSharedLayout } from "@lostcoords/ui/testing"

await page.goto("/groups")
await assertSharedLayout(page, () => page.goto("/expenses"))
```

Rails:

```ruby
require "lostcoords/ui/test/layout_assertions"

class SharedLayoutTest < ApplicationSystemTestCase
  include Lostcoords::Ui::Test::LayoutAssertions

  test "the heading and gutters line up" do
    visit groups_path
    assert_lc_shared_layout do
      visit expenses_path
    end
  end
end
```

## Interaction layout

`assertStableLayout(page, action, options)` checks that selected elements stay in place across an update in the same document. It samples their top-left viewport positions and the page's scroll offset before, during and after the action, including shifts right after a click that page-load CLS omits. A failure names each anchor and its greatest movement on each axis.

Give `elements` one CSS selector per anchor. Start with the anchors rendered and leave out rows or sections that should move. The default `tolerance` is one CSS pixel per axis. Pass a `scroll` selector to check a scroll container in addition to the page, or `scroll: false` to allow the offset to change while the selected elements stay still. Await the update in your action or its `settle` callback, using an observable result like the new content becoming visible.

Import the check from `@lostcoords/ui/testing`, or from `lib/lostcoords/ui/test/testing.mjs` in the installed gem. Use it separately from work budgets, since sampling reads layout each frame.

```typescript
import { assertStableLayout } from "@lostcoords/ui/testing"

// The list can adjust its scroll offset to keep the row in view.
await assertStableLayout(page, () => page.getByRole("button", { name: "Show new expenses" }).click(), {
  elements: ["#expenses-heading", "#current-expense"],
  scroll: false,
  settle: () => page.getByText("New expense", { exact: true }).waitFor(),
})

// Open the loading dialog while its content request is held.
const response = Promise.withResolvers<void>()
await page.route("**/expenses/1/details", async (route) => {
  await response.promise
  await route.continue()
})
await page.getByRole("link", { name: "Open expense" }).click()
await page.getByRole("dialog").waitFor()

await assertStableLayout(page, async () => response.resolve(), {
  elements: ["#expense-title", "#expense-close"],
  settle: () => page.getByRole("dialog").getByText("Expense details").waitFor(),
})
```

Rails:

With Capybara and `capybara-playwright-driver`, `assert_lc_stable_layout` takes the action as a block and shares the same sampler.

```ruby
require "lostcoords/ui/test/layout_assertions"

class ExpenseTest < ApplicationSystemTestCase
  include Lostcoords::Ui::Test::LayoutAssertions

  test "opening expense details keeps the controls in place" do
    visit expenses_path
    click_on "Open expense"

    assert_lc_stable_layout(elements: ["#expense-title", "#expense-close"]) do
      click_on "Load expense details"
      assert_text "Expense details"
    end
  end
end
```

## Strict options

A helper raises on a keyword none of its options takes, unless it is an attribute of the element it renders (`id:`, `title:`, `data:`, `aria:` or any name with a hyphen), and on a value its option doesn't list. A renamed or removed option raises with its replacement. So a test that renders a view finds every option an upgrade renamed:

```text
lc_badge has no variant: option; did you mean tone: :primary?
loading: was removed in 0.24.0; use busy:
Invalid size: :xl for lc_button. Expected one of: :sm, :md, :lg
```

TypeScript:

A component renders as a JSX element, and a prop it doesn't take throws the same way, naming the one meant. The types catch it before the test runs.

## Keep AGENTS.md current

Rails:

`bin/rails g lostcoords_ui:agents` keeps a block in your `AGENTS.md` for the agents that write your views. The block tells them to read the installed version's docs first, and holds the rules, the option vocabulary, the Turbo and Stimulus rules, these checks and an index of every helper's Markdown. The block names the version it was written for. `assert_lc_agents` fails while the block is missing or differs from the installed version’s generated block, so an upgrade's test run tells you to run the generator again. It replaces only the block and leaves the rest of the file as it was. In TypeScript, `bunx lc-check --agents --check` does what `assert_lc_agents` does.

```ruby
# test/lib/ui_agents_test.rb
require "test_helper"
require "lostcoords/ui/test/agents_assertions"

class UiAgentsTest < ActiveSupport::TestCase
  include Lostcoords::Ui::Test::AgentsAssertions

  test("AGENTS.md has the kit's block for this version") { assert_lc_agents(root: Rails.root) }
end
```

TypeScript:

`bunx lc-check --agents` keeps a block in your `AGENTS.md` for the agents that write your views. It names the version it was written for and replaces only the block. With `--check` it writes nothing and fails while the block is missing or differs from the installed version’s generated block, so run it in your checks and an upgrade tells you to write it again.

```shell
bunx lc-check --agents --check
```

## System tests

Rails:

`import "lostcoords/ui"` loads most behaviours the first time their markup is on the page: tooltips, live validation, unsaved changes, autosubmit, tag inputs and more. A test can act before a behaviour has started. The kit holds that first press or keystroke and sends it once the behaviour starts, but the test may check the page before then. `started()` resolves once every behaviour the page has asked for so far has started.

```ruby
# test/application_system_test_case.rb
class ApplicationSystemTestCase < ActionDispatch::SystemTestCase
  driven_by :selenium, using: :headless_chrome

  # Waits until every kit behaviour the page's markup has asked for has started.
  def wait_for_lc_ui
    page.evaluate_async_script(<<~JS)
      const done = arguments[arguments.length - 1]
      import("lostcoords/ui").then((ui) => ui.started()).then(() => done())
    JS
  end
end
```

A press made before then is held and sent once the behaviour starts, so a person loses nothing, but a test should wait. Call it after `visit`, and after an action that brings in new markup, such as a dialog loaded into a frame. Controllers load the same way: wait for what a controller does, as in the next section.

```ruby
test "a change asks before leaving" do
  visit edit_post_path(posts(:draft))
  wait_for_lc_ui

  fill_in "Title", with: "A new title"
  assert_selector "form[data-lc-dirty]"

  click_on "Posts"
  within("dialog[open]") { click_on "Cancel" }
  assert_no_selector "dialog[open]"
  assert_field "Title", with: "A new title"
end
```

In Playwright, the same wait is `await page.evaluate(() => import("lostcoords/ui").then((ui) => ui.started()))`.

TypeScript:

The kit loads most behaviours when their markup first arrives, so a test can check the page before they have started. `started(page)` from `@lostcoords/ui/testing` resolves once every behaviour the page has asked for so far has started. Call it after `goto`, and after an action that brings in new markup.

```tsx
import { started } from "@lostcoords/ui/testing"

await page.goto("/posts/1/edit")
await started(page)                                    // an importmap names lostcoords/ui
await started(page, { entry: "/assets/client.js" })    // a bundled page: the entry exports started
```

A bundled page has no `lostcoords/ui` import to name, so `started` takes the URL of your entry, which exports it:

```tsx
// app/client.ts
import "htmx.org"
import "@lostcoords/ui/hosts/htmx"

export { started } from "@lostcoords/ui/hosts/htmx"
```

## Wait for state, not time

Rails:

A `sleep` is too short on a busy machine and too long on a fast one. Wait for the state instead: Capybara's `assert_selector` and `assert_no_selector` retry until the page matches, up to `Capybara.default_max_wait_time`. The kit puts its states in attributes, so each one has a selector.

```ruby
assert_no_selector "html[aria-busy]"                 # Turbo's visit has rendered
assert_no_selector "form[data-lc-pending]"           # the form's request has answered
assert_no_selector "form[data-lc-validating]"        # live validation has answered
assert_selector "turbo-frame#activity[complete]"     # a lazy frame has loaded
assert_selector "[data-slot=toast]", text: "Saved"   # a toast has arrived
```

- **Overlays**: A dialog is open while it matches `dialog[open]`, a menu or popover while it matches `:popover-open`. Closing animates, so wait for `assert_no_selector "dialog[open]"` before you act on the page behind.
- **Delays**: Autosubmit waits 300 ms after the last key and live validation 400 ms. Wait for the request to answer, not for the delay.
- **Motion**: Under reduced motion the kit's transitions finish at once. With Playwright, `emulate_media(reducedMotion: "reduce")` keeps elements from moving while the test clicks them.

TypeScript:

A fixed wait is too short on a busy machine and too long on a fast one. Playwright's `expect` retries until the page matches, and the kit puts its states in attributes, so each one has a selector. `settled(page)` waits until every animation and transition has ended.

```tsx
await expect(page.locator("form[data-lc-pending]")).toHaveCount(0)   // the form's request has answered
await expect(page.locator("form[data-lc-validating]")).toHaveCount(0) // live validation has answered
await expect(page.locator("#activity[complete]")).toBeVisible()      // a lazy frame has loaded
await expect(page.locator("[data-slot=toast]", { hasText: "Saved" })).toBeVisible()
await settled(page)                                                  // every animation has ended
```

Autosubmit waits 300 ms after the last key and live validation 400 ms. Wait for the request to answer. `page.emulateMedia({ reducedMotion: "reduce" })` keeps elements from moving while the test clicks them.

Online: https://ui.lostcoords.com/testing
