// Builds the htmx project's site: static pages made from the cases' expected HTML (spec/cases/expected,
// the HTML every renderer writes), the htmx entry bundled with code splitting, as a tsf page is, and
// the kit's stylesheet. bin/browser-test runs it with the stylesheet it builds.
//
//   bun test/browser/htmx/build.mjs <htmx directory> <stylesheet> [<turbo directory>]
//
// With a Turbo directory it also builds the Turbo site: the same pages under Turbo and the kit's Turbo host. Both hold a
// page for each case that has interactions (cases/<component>/<case>.html) and cases/interactions.json, which
// test/browser/cases.spec.js runs on them.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { build } from "esbuild"

const root = fileURLToPath(new URL("../../..", import.meta.url))
const [output, stylesheet, turbo] = process.argv.slice(2)
if (!output || !stylesheet) throw new Error("usage: build.mjs <htmx directory> <stylesheet> [<turbo directory>]")

rmSync(output, { recursive: true, force: true })
mkdirSync(output, { recursive: true })
copyFileSync(stylesheet, join(output, "kit.css"))

// The kit, as a bundler resolves it: `lostcoords/ui/<path>` is packages/ui/js/<path>.js, as the
// package's own build rewrites it. Chunks and the entry sit under /assets/lostcoords/ui/, where the
// work budget's trace reader looks for the kit's scripts.
await build({
  entryPoints: { entry: join(root, "test/browser/htmx/entry.js"), expenses: join(root, "test/browser/htmx/expenses.js") },
  outdir: join(output, "assets/lostcoords/ui"),
  chunkNames: "chunks/[name]-[hash]",
  alias: { "lostcoords/ui": join(root, "packages/ui/js") },
  bundle: true,
  splitting: true,
  format: "esm",
  target: "es2022",
  logLevel: "warning",
})

const turboHalves = {}

// The Turbo site: Turbo from the turbo-rails gem (what an importmap pins), the kit's Turbo host, the same loaders.
if (turbo) {
  rmSync(turbo, { recursive: true, force: true })
  mkdirSync(turbo, { recursive: true })
  copyFileSync(stylesheet, join(turbo, "kit.css"))
  const gem = spawnSync("bundle", ["exec", "ruby", "-e", 'print Gem::Specification.find_by_name("turbo-rails").full_gem_path'], { cwd: root, encoding: "utf8" })
  if (gem.status !== 0) throw new Error("bundle exec ruby failed to find turbo-rails")
  // Turbo's half of a module is imported by name (helpers/hosts/turbo.js), as an importmap resolves it: each is an entry
  // of its own, which the pages' importmap names.
  const halves = JSON.parse(readFileSync(join(root, "packages/ui/js/helpers/hosts/turbo.js"), "utf8").match(/HALVES = (\[.*\])/)[1])
  for (const name of halves) turboHalves[`lostcoords/ui/helpers/hosts/turbo/${name}`] = `/assets/lostcoords/ui/helpers/hosts/turbo/${name}.js`
  await build({
    entryPoints: {
      entry: join(root, "test/browser/htmx/entry_turbo.js"),
      ...Object.fromEntries(halves.map((name) => [`helpers/hosts/turbo/${name}`, join(root, `packages/ui/js/helpers/hosts/turbo/${name}.js`)])),
    },
    outdir: join(turbo, "assets/lostcoords/ui"),
    chunkNames: "chunks/[name]-[hash]",
    alias: {
      "lostcoords/ui": join(root, "packages/ui/js"),
      "@hotwired/turbo-rails": join(gem.stdout, "app/assets/javascripts/turbo.min.js"),
    },
    bundle: true,
    splitting: true,
    format: "esm",
    target: "es2022",
    logLevel: "warning",
  })
}

// The cases' expected HTML by component: { dialog: { "dialog.default": "<…>" } }.
const expected = join(root, "spec/cases/expected")
const cases = {}
for (const file of readdirSync(expected).sort()) {
  const name = file.slice(0, -".html".length)
  const component = name.slice(0, name.indexOf("."))
  ;(cases[component] ??= {})[name] = readFileSync(join(expected, file), "utf8")
}

// The same entry from the package a release publishes (bin/build npm), bundled with no alias: its
// files import each other by relative path, as an app's bundler finds them in node_modules. The esbuild
// alias above is how the source resolves, and so cannot tell a path the build wrote wrongly.
const dist = mkdtempSync(join(tmpdir(), "lc-npm-"))
const built = spawnSync("bin/build", ["npm", "--output", dist], { cwd: root, stdio: "inherit" })
if (built.status !== 0) throw new Error("bin/build npm failed")
writeFileSync(
  join(dist, "js/entry.js"),
  `import "htmx.org"
export { host } from "./helpers/host.js"
export { started } from "./htmx.js"`,
)
await build({
  entryPoints: { entry: join(dist, "js/entry.js") },
  nodePaths: [join(root, "node_modules")],
  outdir: join(output, "npm/assets/lostcoords/ui"),
  chunkNames: "chunks/[name]-[hash]",
  bundle: true,
  splitting: true,
  format: "esm",
  target: "es2022",
  logLevel: "warning",
})
rmSync(dist, { recursive: true, force: true })

const importmap = { imports: { "lostcoords/ui": "/assets/lostcoords/ui/entry.js" } }

// What a layout renders on every page: the toast region (with the failure toasts) and the dialog
// the host's confirm opens.
const chrome = `${cases.toast_region["toast_region.requests"]}\n${cases.dialog["dialog.confirm"]}`

function page({ title, body, base = "", head = "", imports = {} }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${head}
<link rel="stylesheet" href="/kit.css">
<script type="importmap">${JSON.stringify({ imports: { "lostcoords/ui": `${base}${importmap.imports["lostcoords/ui"]}`, ...imports } })}</script>
<script type="module" src="${base}/assets/lostcoords/ui/entry.js"></script>
</head>
<body>
<main id="main">
${body}
</main>
${chrome}
</body>
</html>
`
}

const write = (path, html) => {
  mkdirSync(dirname(join(output, path)), { recursive: true })
  writeFileSync(join(output, path), html)
}
// A page both sites have: the Turbo site's names Turbo's halves in its importmap.
const writeBoth = (path, options) => {
  write(path, page(options))
  if (!turbo) return
  mkdirSync(dirname(join(turbo, path)), { recursive: true })
  writeFileSync(join(turbo, path), page({ ...options, imports: turboHalves }))
}

// A dialog that arrives open is modal, and Escape closes one at a time: the dialog page keeps the
// one case the specs open on load (open-no-trigger) open, and the other cases' dialogs closed.
const arrivesOpen = (name) => name === "dialog.open-no-trigger"
const closed = (html) => html.replace(/ (?:open=""|data-lc-sheet-open="true")/g, "")

// A page for each component: its cases, each in a section of its own.
for (const [component, byName] of Object.entries(cases)) {
  const sections = Object.entries(byName).map(
    ([name, html]) =>
      `<section id="case-${name.slice(component.length + 1)}">\n${component === "dialog" && !arrivesOpen(name) ? closed(html) : html}</section>`,
  )
  writeBoth(`${component}.html`, { title: component, body: sections.join("\n") })
}

// Sixty copies of one case of a component, with each copy's ids made its own.
const COPIES = 60
function copies(html, count) {
  const ids = [...new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]))].sort(
    (a, b) => b.length - a.length,
  )
  return Array.from({ length: count }, (_, index) => {
    let copy = html
    for (const id of ids) {
      const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      copy = copy.replace(new RegExp(`(?<![\\w-])${escaped}(?![\\w-])`, "g"), `${id}-${index}`)
    }
    return `<div class="stress-copy">${copy}</div>`
  }).join("\n")
}
for (const [component, name] of [["tabs", "default"], ["dialog", "default"], ["combobox", "choices"]]) {
  const html = cases[component][`${component}.${name}`]
  writeBoth(`stress/${component}.html`, {
    title: `${component} x ${COPIES}`,
    body: `<div id="stress">\n${copies(html, COPIES)}\n</div>`,
  })
}

// The pages the specs swap: each button asks the fixture server (server.mjs) for one answer.
const swapPage = readFileSync(join(root, "test/browser/htmx/swaps.html"), "utf8")
const tabs = cases.tabs["tabs.default"]
write("swaps.html", page({ title: "swaps", body: swapPage.replace("<!-- tabs -->", tabs) }))
// One of each thing a person can have open while a live update morphs the page (refresh.spec.js). The
// components' own pages repeat ids, which a morph matches elements by.
const openable = ["menu.default", "combobox.choices", "search.default"].map((name) => cases[name.split(".")[0]][name])
write("refresh.html", page({ title: "refresh", body: openable.join("\n") }))
write("forms.html", page({ title: "forms", body: readFileSync(join(root, "test/browser/htmx/forms.html"), "utf8") }))
// Use the actual TSX examples. The docs conformance test compares them to Rails.
const specimens = ["editor", "split"].map((name) =>
  readFileSync(join(root, `test/dummy/app/views/showcase/specimens/_expense_${name}.tsx`), "utf8").replaceAll("EXAMPLE_ID", name),
)
const modulePath = join(output, "expenses.tsx")
const tags = [...new Set(specimens.join("").match(/(?<=<)Lc\w+/g))]
writeFileSync(modulePath, `/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { h, Fragment, ${tags.join(", ")} } from "${join(root, "packages/ui/jsx/index.ts")}"
export default <>${specimens.join("\n")}</>`)
const expensePage = (await import(modulePath)).default
rmSync(modulePath)
write("expenses.html", page({ title: "Expenses", body: `${expensePage}<script type="module" src="/assets/lostcoords/ui/expenses.js"></script>` }))

// The frames page and what the server answers it with, written by the kit's own components (frames.tsx).
const framed = spawnSync("bun", [join(root, "test/browser/htmx/frames.tsx"), output], { cwd: root, stdio: "inherit" })
if (framed.status !== 0) throw new Error("frames.tsx failed")
write("frames.html", page({ title: "frames", body: readFileSync(join(output, "frames-body.html"), "utf8") }))
// The Errors guide's stream example as it is written there (docs_errors.rb TS_STREAM_REFRESH): a source that
// fetches the list at each connection.
write(
  "stream.html",
  page({
    title: "stream",
    body: `<h1>Stream</h1>
<div id="stream" hx-sse:connect="/feed/stream"></div>
<ul id="feed" hx-get="/feed" hx-trigger="htmx:sse:after:connection from:#stream" hx-swap="outerMorph"></ul>`,
  }),
)
// A page that asks for view transitions, with a named element a boosted visit moves to the next
// page's, and a link whose swap is what the spec watches.
const named = (name) => `<div id="card" data-lc-transition-name="${name}" data-lc-transition-pressed-only="" style="inline-size: 8rem; block-size: 4rem">Card</div>`
const transitionHead = '<meta name="view-transition" content="same-origin" data-lc-view-transition="named">'
write(
  "transitions.html",
  page({
    title: "transitions",
    head: transitionHead,
    body: `<h1>Transitions</h1><a id="named" href="/transitions-next.html" hx-boost="true">${named("card")}Next</a><a id="plain" href="/next.html" hx-boost="true">Plain</a>`,
  }),
)
write(
  "transitions-next.html",
  page({ title: "transitions next", head: transitionHead, body: `<h1 id="arrived">Next</h1>${named("card")}` }),
)
write(
  "next.html",
  page({ title: "next", body: `<h1 id="arrived">Next page</h1>\n<a href="/swaps.html" hx-boost="true">Back to swaps</a>\n<a id="back" href="/forms.html" hx-boost="true">Back to forms</a>` }),
)
// What a morph brings: the same tabs with the first tab chosen, as the server renders them, and a
// changed panel text, so a spec can tell the morph ran.
write("fx/morph.html", tabs.replace("Pay every month", "Pay every month, updated"))
// The swap under Turbo, for the budget both hosts hold (test/browser/budgets.spec.js): a link that loads the same
// answer into a frame, which Turbo swaps in as htmx's morph does.
if (turbo) {
  const frame = (content) => `<turbo-frame id="morph-area">\n${content}\n</turbo-frame>`
  mkdirSync(join(turbo, "fx"), { recursive: true })
  writeFileSync(
    join(turbo, "swaps-frame.html"),
    page({
      title: "swaps",
      imports: turboHalves,
      body: `<h1>Swaps</h1>\n${frame(tabs)}\n<a id="morph" href="/fx/morph.html" data-turbo-frame="morph-area">Morph</a>`,
    }),
  )
  writeFileSync(
    join(turbo, "fx/morph.html"),
    page({ title: "morph", imports: turboHalves, body: frame(tabs.replace("Pay every month", "Pay every month, updated")) }),
  )
}

// Tabs inside the region they swap, as htmx apps write them: each link asks the server for its tab
// (hx-get, into #tab-area), which answers the tab row and the tab's content, the Stats one taller.
// The page has room above and below the area, so a spec can scroll it.
const TABS = [["overview", "Overview"], ["stats", "Stats"]]
const tabArea = (current) => {
  const links = TABS.map(
    ([id, label]) =>
      `<li data-slot="nav-list-item"><a data-slot="nav-list-link" href="/fx/tab-${id}.html" hx-get="/fx/tab-${id}.html" hx-target="#tab-area" ${id === current ? 'aria-current="page"' : ""}><span data-slot="nav-list-label">${label}</span></a></li>`,
  ).join("")
  const body = current === "stats" ? `<p>The stats.</p>${"<p>More stats.</p>".repeat(60)}` : "<p>The overview.</p>"
  return `<nav aria-label="Tabs" class="lc-nav-list lc-nav-list--horizontal lc-nav-list--underline" data-controller="lc-nav" data-lc-current="" data-slot="nav-list"><span aria-hidden="true" data-slot="nav-list-indicator"></span><ul role="list">${links}</ul></nav>\n${body}`
}
const filler = (label) => `<div style="block-size: 120vh">${label}</div>`
write(
  "tabswap.html",
  page({
    title: "tab swap",
    body: `${filler("Above")}<div id="tab-area">${tabArea("overview")}</div>${filler("Below")}`,
  }),
)
for (const [id] of TABS) write(`fx/tab-${id}.html`, tabArea(id))

// The built package's page (built_package.spec.js): a dialog and its opener, a menu, and a button
// whose answer brings a toast, which the bundle from the published files has to make work.
write(
  "npm/index.html",
  page({
    base: "/npm",
    title: "built package",
    body: `${cases.dialog["dialog.default"]}\n${cases.menu["menu.default"]}\n<button type="button" id="header-toast" hx-get="/fx/header-toast" hx-swap="none">Toast</button>`,
  }),
)

// A page for each case that has interactions, on each site, and the list test/browser/cases.spec.js runs.
const listing = []
for (const file of readdirSync(join(root, "spec/cases")).sort()) {
  if (!file.endsWith(".yml") || file === "normalize.yml") continue
  const { component, cases: list } = Bun.YAML.parse(readFileSync(join(root, "spec/cases", file), "utf8"))
  for (const kase of list) {
    if (!kase.interactions?.length) continue
    const html = cases[component]?.[`${component}.${kase.name}`]
    if (!html) throw new Error(`${component} ${kase.name} has interactions and no expected HTML`)
    const path = `cases/${component}/${kase.name}.html`
    for (const directory of [output, turbo].filter(Boolean)) {
      mkdirSync(dirname(join(directory, path)), { recursive: true })
      const imports = directory === turbo ? turboHalves : {}
      writeFileSync(join(directory, path), page({ title: `${component} ${kase.name}`, body: html, imports }))
    }
    for (const interaction of kase.interactions)
      listing.push({ component, case: kase.name, name: interaction.name, steps: interaction.steps, page: `/${path}` })
  }
}
for (const directory of [output, turbo].filter(Boolean)) {
  mkdirSync(join(directory, "cases"), { recursive: true })
  writeFileSync(join(directory, "cases/interactions.json"), JSON.stringify(listing, null, 2))
}
