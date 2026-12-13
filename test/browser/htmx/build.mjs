// Builds the htmx project's site: static pages made from the cases' expected HTML (spec/cases/expected,
// the HTML every renderer writes), the htmx entry bundled with code splitting, as a tsf page is, and
// the kit's stylesheet. bin/htmx-site runs it with the stylesheet it builds.
//
//   node test/browser/htmx/build.mjs <directory> <stylesheet>
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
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

const importmap = { imports: { "lostcoords/ui": "/assets/lostcoords/ui/entry.js" } }

// What a layout renders on every page: the toast region (with the failure toasts) and the dialog
// the host's confirm opens.
const chrome = `${cases.toast_region["toast_region.requests"]}\n${cases.dialog["dialog.confirm"]}`

function page({ title, body }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="stylesheet" href="/kit.css">
<script type="importmap">${JSON.stringify(importmap)}</script>
<script type="module" src="/assets/lostcoords/ui/entry.js"></script>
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

// A page for each component: its cases, each in a section of its own.
for (const [component, byName] of Object.entries(cases)) {
  const sections = Object.entries(byName).map(
    ([name, html]) => `<section id="case-${name.slice(component.length + 1)}">\n${html}</section>`,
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
write(
  "next.html",
  page({ title: "next", body: `<h1 id="arrived">Next page</h1>\n<a href="/swaps.html" hx-boost="true">Back to swaps</a>` }),
)
// What a morph brings: the same tabs with the first tab chosen, as the server renders them, and a
// changed panel text, so a spec can tell the morph ran.
write("fx/morph.html", tabs.replace("Pay every month", "Pay every month, updated"))
