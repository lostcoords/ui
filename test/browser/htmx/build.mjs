// Builds the htmx project's site: static pages made from the cases' expected HTML (spec/cases/expected,
// the HTML every renderer writes), the htmx entry bundled with code splitting, as a tsf page is, and
// the kit's stylesheet. bin/browser-test runs it with the stylesheet it builds.
//
//   node test/browser/htmx/build.mjs <directory> <stylesheet>
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { build } from "esbuild"

const root = fileURLToPath(new URL("../../..", import.meta.url))
const [output, stylesheet] = process.argv.slice(2)
if (!output || !stylesheet) throw new Error("usage: build.mjs <directory> <stylesheet>")

rmSync(output, { recursive: true, force: true })
mkdirSync(output, { recursive: true })
copyFileSync(stylesheet, join(output, "kit.css"))

// The kit, as a bundler resolves it: `lostcoords/ui/<path>` is packages/ui/js/<path>.js, as the
// package's own build rewrites it. Chunks and the entry sit under /assets/lostcoords/ui/, where the
// work budget's trace reader looks for the kit's scripts.
await build({
  entryPoints: { entry: join(root, "test/browser/htmx/entry.js") },
  outdir: join(output, "assets/lostcoords/ui"),
  chunkNames: "chunks/[name]-[hash]",
  alias: { "lostcoords/ui": join(root, "packages/ui/js") },
  bundle: true,
  splitting: true,
  format: "esm",
  target: "es2022",
  logLevel: "warning",
})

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

function page({ title, body, base = "", head = "" }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${head}
<link rel="stylesheet" href="/kit.css">
<script type="importmap">${JSON.stringify({ imports: { "lostcoords/ui": `${base}${importmap.imports["lostcoords/ui"]}` } })}</script>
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
  write(`${component}.html`, page({ title: component, body: sections.join("\n") }))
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
  write(
    `stress/${component}.html`,
    page({ title: `${component} x ${COPIES}`, body: `<div id="stress">\n${copies(html, COPIES)}\n</div>` }),
  )
}

// The pages the specs swap: each button asks the fixture server (server.mjs) for one answer.
const swapPage = readFileSync(join(root, "test/browser/htmx/swaps.html"), "utf8")
const tabs = cases.tabs["tabs.default"]
write("swaps.html", page({ title: "swaps", body: swapPage.replace("<!-- tabs -->", tabs) }))
write("forms.html", page({ title: "forms", body: readFileSync(join(root, "test/browser/htmx/forms.html"), "utf8") }))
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
