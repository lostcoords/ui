# Performance

The kit's components restyle a few elements when something changes and lay the page out once when an overlay opens. Your app's own CSS and scripts can undo that for the whole page. Each rule below says what a pattern costs in Chromium and what to write instead. What makes your own pages fast, from the server's answer to a tap, is in the [Fast pages guide](https://ui.lostcoords.com/fast-pages).

## Keep restyles small

Chromium files each rule under the class, id, attribute or element of the part it styles, and tries the rule only on elements that have one. A rule whose last part names none of these, such as `:is()` with several arguments, `*` or `:not(:last-child)`, is tried on every element in every restyle. The kit had 150 of them until 0.21.

```css
/* Avoid: Chromium tries each of these on every element in every restyle. */
.card > :is(h2, h3) { margin-block-end: 0; }
.toolbar > * { flex: none; }
[data-busy] * { cursor: progress; }

/* Write: a plain list, or a class on the element you style. */
.card > h2, .card > h3 { margin-block-end: 0; }
.toolbar-item { flex: none; }
[data-busy] .toolbar-item { cursor: progress; }
```

A `:has()` on `html`, `:root` or `body` is checked again across the page whenever an element it names changes anywhere. Chromium keeps one set of the names in every `:has()` on the page, so a root `:has()` also runs when an element that any other `:has()` names changes. Set an attribute on `<html>` from the script that changes the state.

```css
/* Avoid: checked again across the whole page when any dialog opens or closes. */
body:has(dialog[open]) { overflow: hidden; }

/* Write: an attribute the script that opens the dialog sets on <html>. */
html[data-scroll-lock] { overflow: hidden; }
```

Some Tailwind utilities compile to these shapes. `space-y-*` and `divide-y` style `> :not(:last-child)`, which has no key. `group-data-*` and `group-aria-*` style every element inside the group, so a change to the group restyles all of them; on a list of 2,600 elements that was every fold. `group-has-*` restyles every element on the page after any change. Use `gap`, a border on each item, and `in-data-*` or `in-aria-*` on the element itself.

```erb
<%# Avoid: divide-y and space-y-2 have no key, and group-data-[open]: restyles every element in the group when it changes. %>
<ul class="group divide-y space-y-2" data-open>
  <li class="group-data-[open]:block">…</li>
</ul>

<%# Write: gap, a border on each item, and in-data-[open]: on the element it styles. %>
<ul class="grid gap-related" data-open>
  <li class="border-b in-data-[open]:block">…</li>
</ul>
```

Chromium skips a write that leaves an attribute's value as it was, except for `lang` and `dir`: setting either restyles every element inside the element, even to its current value. Turbo sets `<html lang>` on every visit, so compare the value before you write it.

Custom properties inherit, so a script that changes one on a container at every step of a drag or a scroll restyles every element inside it. Register the property without inheritance and read it on the element it moves.

```css
/* A script sets --drag-offset on the sheet as it moves. Registered without inheritance, a change
   restyles the sheet alone, not every element inside it. */
@property --drag-offset {
  syntax: "<length>";
  inherits: false;
  initial-value: 0px;
}

.sheet { translate: 0 var(--drag-offset); }
```

On a long list, most restyles are of cards nobody can see. Give each card `content-visibility: auto` and a size to stand in for it, at every width. The kit's emoji picker styles only the emoji near the screen this way.

```css
/* The browser skips the style and layout of a card until it nears the screen. */
.result-card {
  content-visibility: auto;
  contain-intrinsic-size: auto 12rem;
}
```

## Animate without layout

Opacity, `transform`, `translate`, `scale`, `rotate` and colours animate without laying the page out. A width, a height, an offset or a margin lays out the element and what follows it in every frame, and `transition: all` animates those too when they change. The kit animates a layout property in five places, each for a reason its stylesheet states: a collapsible opens to its content's height, a dialog slides to a new width, and three indicators follow their item.

```css
/* Avoid: lays out the panel, and everything after it, in every frame. */
.panel { transition: height 300ms, margin-top 300ms; }
.panel { transition: all 300ms; }

/* Write: opacity and transforms animate without layout. */
.panel { transition: opacity 300ms, translate 300ms; }
```

## Read, then write

Reading a size or a position (`getBoundingClientRect()`, `offsetHeight`, `getComputedStyle()`) after a write makes the browser lay the page out before it can answer. Do every read before the first write. Before 0.21, a menu forced eight layouts as it opened; it now forces one.

```javascript
// Avoid: each read after a write lays the page out again.
panel.style.top = `${anchor.getBoundingClientRect().bottom}px`
panel.style.left = `${anchor.getBoundingClientRect().left}px`
panel.style.maxHeight = `${innerHeight - panel.getBoundingClientRect().top}px`

// Write: read first, then write, and compute what you would measure again.
const rect = anchor.getBoundingClientRect()
panel.style.top = `${rect.bottom}px`
panel.style.left = `${rect.left}px`
panel.style.maxHeight = `${innerHeight - rect.bottom}px`
```

A scroll listener runs in every frame of a scroll. Follow the scroll with an `IntersectionObserver`, which tells you when an element crosses a line, or with a scroll-driven animation in CSS. The kit's table of contents reads the layout only from what its observers report: an observer's callback can run after another script has changed the page, and a measurement there lays the page out again. Its links it measures in a `ResizeObserver`'s callback, which runs just after layout. Don't measure what is off screen: a measurement inside a `content-visibility: auto` card lays that card out.

```javascript
// Avoid: runs, and measures every section, in every frame of a scroll.
addEventListener("scroll", () => {
  current = sections.findLast((section) => section.getBoundingClientRect().top < 80)
})

// Write: the browser says when a section crosses the line.
const observer = new IntersectionObserver(markCurrent, { rootMargin: "-80px 0px -60% 0px" })
for (const section of sections) observer.observe(section)
```

## One listener for many components

Every Stimulus controller costs its actions and three MutationObservers, and Turbo builds them again on every visit and every Back. A page of 60 cards with three tooltips each had 180 controllers. The kit's tooltips, copy buttons, collapsibles and dialog triggers now share one listener on the document. Do the same for a component your app repeats, and keep its state in an attribute on the element.

```javascript
// One listener on the document serves every favourite button, however many the page renders.
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-favorite]")
  if (button) toggleFavorite(button)
})
```

Menus, popovers, split buttons and the dock's menu run the same way: one set of listeners on the document runs them all, with no controller each, so a page of 60 menus and 60 popovers connects none. Your code reaches one with `panelFor(element)` from `lostcoords/ui/helpers/panels`, which gives the menu or popover around an element.

Render one copy of a control and change its look with `data-state`, rather than rendering every state and hiding all but one. The copy button rendered its idle, copied and error states with an icon each: 720 buttons were 10,800 elements. Render about 20 items of a long list and load the rest in a `turbo_frame_tag` with `loading: :lazy`.

## Load modules at once

Rails:

A browser learns of a module's imports only once the module has arrived, so a page whose modules import others fetches them one round trip after another: a phone waited about three extra round trips before a tap worked. `lc_module_preload_tags` asks for everything `application.js` imports, however deep, and `lc_controller_preload_tags`, last in `<body>`, for the controllers the page names, which the lazy loader imports by a name it builds at runtime. Both read the sources, so the list can't drift.

```erb
<%# app/views/layouts/application.html.erb, instead of javascript_importmap_tags %>
<head>
  <%= stylesheet_link_tag "tailwind", "data-turbo-track": "reload" %>
  <%= javascript_inline_importmap_tag %>
  <%= lc_module_preload_tags %>
  <%= javascript_import_module_tag "application" %>
</head>
<body>
  <%= yield %>
  <%= lc_controller_preload_tags %>
</body>
```

Put them after the stylesheets. The head's adds the links from a small script, which waits for the stylesheets above it, so the modules don't share the network with the CSS the first paint needs. As plain `<link rel="modulepreload">` tags the browser fetches them at once: with the network slowed to a phone's, a docs page painted 650 ms later. This way it paints as early as with no preloads and is ready about half a second sooner. The body's list is data, not a script: Turbo would run a body script again on every visit with the new response's nonce, which a per-request Content Security Policy refuses. The head's script reads the list once the parser has finished, on the first load, and `import "lostcoords/ui"` after each Turbo visit. It watches nothing while the page parses: a `MutationObserver` on the document checks every element the parser adds, which cost a phone 25 ms of script on the foundations page. A heavy module a page loads after its first paint on purpose, such as a map's library, takes `lc_module_preload_tags "controllers/map_controller", dynamic: true, after: :first_paint`, and `lc_controller_preload_tags except: %w[map]` leaves its controller out of the body's list. `lc_module_preload_tags "application", "admin"` takes more entry points, and `dynamic: true` follows `import("…")` too. `under:` names your loader's prefix if it isn't `"controllers"`, and an app with its own loader passes `resolve: ->(identifier) { url }`. A module's imports are read once per process and digest. The head's script is `data-turbo-eval="false"`, so a visit never runs it again under the first response's policy.

A search and an emoji picker start closed, so they start their controllers on first use: `import "lostcoords/ui"` adds the controller at the first press, focus or change inside one, or at search's shortcut, which works from the first load, and the press then does what it was meant to. `lc_controller_preload_tags` leaves them out of the page's list, so the emoji page of these docs fetches about 14 KB less gzipped script at load, and asks for each one's modules together as it starts. Code that needs the controller waits for `lc-search:connect` or `lc-emoji-picker:connect`.

TypeScript:

A browser learns of a chunk's imports only once the chunk has arrived, so the entry's chunks load one round trip after another. Build with `--metafile` and list every chunk the entry imports as a `modulepreload` link, after the stylesheet. A dynamic `import()`, which loads a controller on first use, stays lazy.

```shell
bun build app/client.ts --splitting --outdir public/assets --metafile public/assets/meta.json
```

```tsx
// app/preload.ts: the chunks the entry imports, however deep. A dynamic import() stays lazy.
const { outputs } = await Bun.file("public/assets/meta.json").json()

export function preloads(file = "./client.js", seen = new Set<string>()) {
  for (const { path, kind } of outputs[file]?.imports ?? [])
    if (kind === "import-statement" && !seen.has(path)) preloads(path, seen.add(path))
  return [...seen]
}

// app/layout.tsx, after the stylesheet link
{preloads().map((file) => <link rel="modulepreload" href={`/assets/${file.slice(2)}`} />)}
<script type="module" src="/assets/client.js"></script>
```

## How the kit checks itself

These checks run on every change to the kit, so a release can't make your pages slower without a failing test.

- **Stylesheet test**: Every rule in the built stylesheet has a key, no `:has()` on the root searches the page, and no rule styles every element inside a `:has()` or an `aria-busy` element.
- **Work budgets**: In Chromium, on every component page, an added element restyles at most 10 elements and a page at rest restyles only what it animates. The same holds on a page of 60 copies of a repeated component (a rating, a tag input, a carousel, a combobox, pagination, a progress bar, an avatar, a lazy frame, a reveal, a table's rows, a copy, share, resend or hotkey button, a menu and a popover), which takes no Stimulus controller per copy, except one per carousel and per combobox. Opening a menu (one of 60 too), popover, dialog or toast forces at most one layout, a tooltip three and the emoji picker ten; choosing a tab, pressing a toggle, copying or opening a collapsible forces none, and neither does live validation, a form marked unsaved, a hotkey, a rating, a tag added or removed, a page appended to an infinite list, a polled or lazy frame loading, a reveal, a resend countdown or a recent search. A carousel's next slide, a form step, a dragged row and a request toast force one. The budgets count work, not time, so they give the same answer on any machine.
- **Module preloads**: With every module held back as on a slow network, each docs page asks for all the modules it loads before the first one arrives, in Chromium, WebKit and Firefox, and on a Turbo visit too. A module that no page preloads fails the docs export. A test fails when any script observes the document while the page parses.
- **House rules**: A kit transition or animation of a size, an offset or a spacing states its reason, and kit scripts don't listen to scroll.

## What the stylesheet check finds

TypeScript:

`bunx lc-check` holds the stylesheet you name in `lc-check.config.ts` to the same rules as the kit's (see the [Checks and testing guide](https://ui.lostcoords.com/testing#stylesheet)). Each finding, and its fix:

Rails:

`assert_lc_stylesheet` holds your app's stylesheet to the same rules as the kit's (see the [Checks and testing guide](https://ui.lostcoords.com/testing#stylesheet)). Each finding, and its fix:

- **No key**: The last part of the rule names no class, id, attribute or element, so Chromium tries it on every element in every restyle. Write a plain selector list, put a class on the element, or use `gap` instead of `space-*` and `divide-*`.
- **A :has() on the root**: Chromium checks it again across the page whenever an element it names changes anywhere. Set an attribute on `<html>` from the script, or keep the argument to a fixed depth, such as `html:has(> body > dialog[open])`.
- **Everything under a :has()**: Tailwind's `group-has-*` and `peer-has-*` style every element inside or after the group, and Chromium restyles the whole page after any change to the DOM. Name the state as a variant of the element you style: `@custom-variant checked-row (.row:has(:checked) &);`.
- **A :has() that styles something inside**: A rule such as `has-[input:not(:checked)]:[&_.text]:text-muted` makes Chromium restyle the whole row when anything in it changes. Set a variable on the row, `has-[input:not(:checked)]:[--row-ink:var(--muted-foreground)]`, and read it where the text is styled: `text-(--row-ink)`. A helper's own class, such as `lc-card--interactive`, can key it too.
- **Everything inside aria-busy**: Tailwind's `group-aria-busy-*` styles every element inside a busy element. Turbo and the htmx host mark `<html>` busy during a visit, so each visit restyles the whole page. Use the `in-aria-busy` variant on the element itself.

Chromium's own notes explain how it [matches rules to elements](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/core/css/style-calculation.md) and [decides what a change restyles](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/core/css/style-invalidation.md).

The work budgets ([Checks and testing guide](https://ui.lostcoords.com/testing#work)) hold your pages to the kit's own: an added element restyles at most 10 elements, a page at rest restyles only what it animates, and an interaction forces no layout.

## Measure your own pages

Measure a production build, on a phone or with the CPU slowed four times in Chrome's DevTools. In the Performance panel, a Recalculate Style event lists the elements it affected, and a layout a script forced is marked as a forced reflow with the line that caused it. Time the interactions people use, such as opening a menu, going Back or filtering a list, as well as the first load. To count controllers, run `document.querySelectorAll("[data-controller]").length` on a long page.

To compare two versions of a page with a script, measure so the difference is real:

- **Production mode**: A production build: precompiled and minified assets. A development server measures unbundled modules.
- **A real GPU**: Headless Chromium draws WebGL in software unless it starts with `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`, which can double the blocking time of a page with a map.
- **Both widths**: A phone (four times slower CPU, 10 Mbit/s, 40 ms) and a desktop. Fix the cause at every width.
- **Interleaved runs**: Alternate the two versions in fresh browser contexts, at least five pairs, and report the median, the range and the errors. Start both servers fresh and send each page 15 requests before measuring, since a server that has run longer answers faster.
- **Marks inside the page**: Playwright's polling slows to every 500 ms and stalls while a canvas renders, so time "when did it appear" with a `MutationObserver` in the page.
- **Interactions**: Time from the input to the frame after the result shows, and read INP from Event Timing entries with `durationThreshold: 16`.

Before reporting a number, name what limits it, and confirm the change ran: the work happened, nothing errored, and the build was production.

Online: https://ui.lostcoords.com/performance
