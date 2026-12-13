// Every event the kit dispatches, held to its declaration (`event` in app/helpers, which the contract
// publishes as event_details): the keys of its detail, whether it bubbles, whether it cancels. The
// sources are read, not run, so a dispatch that grows a key or a flag fails here until the
// declaration, the docs page and the CHANGELOG say so.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { readdirSync, readFileSync } from "node:fs"
import { test } from "node:test"

const root = new URL("../../", import.meta.url)
const js = new URL("packages/ui/js/", root)

const declared = JSON.parse(
  execFileSync(
    "bundle",
    [
      "exec",
      "ruby",
      "-rbundler/setup",
      "-rrails",
      "-rjson",
      "-e",
      'require "./lib/lostcoords/ui"; puts Lostcoords::Ui::Component.event_details.to_json',
    ],
    { cwd: root, encoding: "utf8" },
  ),
)

const sources = Object.fromEntries(
  readdirSync(js, { recursive: true })
    .filter((path) => path.endsWith(".js"))
    .map((path) => [path, readFileSync(new URL(path, js), "utf8")]),
)

// Keys that reach a detail through a spread, from the callers of the function that dispatches it.
const SPREAD = {
  "lc-combobox:change": ["value", "label", "values"],
  "lc:leave": ["incoming"],
  "lc:visit": ["url", "action", "source", "transition"],
}
// Hosts that dispatch for several identifiers: panels.js and floating_panel.js for menus and popovers.
const HOSTED = {
  "lc-menu": ["helpers/panels.js", "helpers/floating_panel.js"],
  "lc-popover": ["helpers/panels.js", "helpers/floating_panel.js"],
}
// The helper functions that dispatch with their own flags: the detail is their third argument.
const LOCAL = { "helpers/copy.js": "lc-copy:before-share", "helpers/validate.js": "lc-validate:start" }

// The text between the bracket at index and its match.
function inside(text, index) {
  let depth = 0
  let quote = null
  for (let i = index; i < text.length; i++) {
    const c = text[i]
    if (quote) {
      if (c === "\\") i++
      else if (c === quote) quote = null
    } else if (`"'\``.includes(c)) quote = c
    else if ("([{".includes(c)) depth++
    else if (")]}".includes(c) && --depth === 0) return text.slice(index + 1, i)
  }
  throw new Error("unbalanced")
}

// The pieces of a list at its top level, split by commas.
function split(text) {
  const pieces = []
  let depth = 0
  let quote = null
  let from = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quote) {
      if (c === "\\") i++
      else if (c === quote) quote = null
    } else if (`"'\``.includes(c)) quote = c
    else if ("([{".includes(c)) depth++
    else if (")]}".includes(c)) depth--
    else if (c === "," && depth === 0) {
      pieces.push(text.slice(from, i))
      from = i + 1
    }
  }
  pieces.push(text.slice(from))
  return pieces.map((piece) => piece.trim()).filter(Boolean)
}

function properties(object) {
  return Object.fromEntries(
    split(object).map((piece) => {
      if (piece.startsWith("...")) return [piece, ""]
      const [, key, value] = piece.match(/^(\w+)\s*(?::\s*([\s\S]*))?$/)
      return [key, value ?? key]
    }),
  )
}

function objectAfter(text, from) {
  const open = text.indexOf("{", from)
  return open === -1 ? null : properties(inside(text, open))
}

// What one dispatch says of its event: open is the call's parenthesis, rest what follows the name.
function readSite(path, text, open, rest, { local, stimulus }) {
  const options = objectAfter(rest, 0)
  const given = local ? {} : (options ?? {})
  let detail = local ? options : given.detail
  if (typeof detail === "string") {
    detail = detail.startsWith("{")
      ? properties(inside(detail, 0))
      : objectAfter(text, text.search(new RegExp(`const ${detail} = \\{`)))
  }
  return {
    path,
    keys: Object.keys(detail ?? {}).filter((key) => !key.startsWith("...")),
    bubbles: local || stimulus ? given.bubbles !== "false" : given.bubbles === "true",
    cancelable: given.cancelable === "true",
  }
}

// Every site that dispatches name, from the sources.
function sitesOf(name) {
  const [prefix, short] = name.split(":")
  const sites = []
  for (const [path, text] of Object.entries(sources)) {
    const aliases = [`"${name}"`]
    for (const [, constant] of text.matchAll(new RegExp(`const (\\w+) = "${name}"`, "g")))
      aliases.push(constant)
    for (const alias of aliases) {
      for (let at = text.indexOf(alias); at !== -1; at = text.indexOf(alias, at + 1)) {
        const before = text.slice(Math.max(0, at - 60), at)
        // host.js's signal(type, detail): on the document, so it neither bubbles nor cancels.
        const signal = /signal\(\s*$/.test(before)
        const local = signal || /dispatch\(\w+,\s*$/.test(before)
        if (!local && !/CustomEvent\(\s*(?:[^"(),]*\?\s*(?:"[^"]*"\s*:\s*)?)?$/.test(before)) continue
        const open = text.lastIndexOf("(", at)
        const rest = inside(text, open).slice(at + alias.length - open - 1)
        const site = readSite(path, text, open, rest, { local })
        if (local) site.cancelable = text.includes(`type === "${name}"`) && LOCAL[path] === name
        if (signal) {
          site.bubbles = false
          // signal(type, detail, true) cancels (lc:leave: a listener that holds a morphed element).
          site.cancelable = /,\s*true\s*$/.test(rest.trim())
        }
        sites.push(site)
      }
    }
    const own = path === `controllers/${prefix.replaceAll("-", "_")}_controller.js`
    if (own || HOSTED[prefix]?.includes(path)) {
      const call = new RegExp(`this\\.dispatch\\("${short}"`, "g")
      for (const match of text.matchAll(call)) {
        const open = match.index + "this.dispatch".length
        const rest = inside(text, open).slice(match[0].length - "this.dispatch(".length)
        const site = readSite(path, text, open, rest, { stimulus: true })
        // Stimulus's own dispatch cancels unless told not to; the kit's panel hosts do not.
        if (own) site.cancelable = !/cancelable:\s*false/.test(rest)
        sites.push(site)
      }
    }
  }
  return sites
}

// Events an app or a server sends and the kit only hears: no source dispatches them, one listens.
const HEARD = ["lc:toast", "lc:announce"]

for (const [name, event] of Object.entries(declared)) {
  if (HEARD.includes(name)) {
    test(`${name}: the kit listens for it`, () => {
      assert.ok(Object.values(sources).some((text) => text.includes(`addEventListener("${name}"`)))
    })
    continue
  }
  test(`${name}: its detail keys, bubbling and cancelling are the declared ones`, () => {
    const sites = sitesOf(name)
    assert.ok(sites.length > 0, `no source dispatches ${name}`)
    const keys = [...new Set([...sites.flatMap((site) => site.keys), ...(SPREAD[name] ?? [])])]
    assert.deepEqual(keys.sort(), Object.keys(event.detail).sort(), `${name} detail keys`)
    for (const site of sites) {
      assert.equal(site.bubbles, event.bubbles, `${name} bubbles, from ${site.path}`)
      assert.equal(site.cancelable, event.cancelable, `${name} cancelable, from ${site.path}`)
    }
  })
}

test("no source dispatches an event that is not declared", () => {
  const found = new Set()
  for (const [path, text] of Object.entries(sources)) {
    for (const [, name] of text.matchAll(/CustomEvent\(\s*["`](lc[-:\w]*:[\w-]+)["`]/g)) found.add(name)
    for (const [, name] of text.matchAll(/dispatch\(\w+,\s*"(lc[-\w]*:[\w-]+)"/g)) found.add(name)
    for (const [, name] of text.matchAll(/signal\(\s*"(lc[-\w]*:[\w-]+)"/g)) found.add(name)
    const controller = path.match(/^controllers\/(lc_\w+)_controller\.js$/)
    if (controller)
      for (const [, short] of text.matchAll(/this\.dispatch\("([\w-]+)"/g))
        found.add(`${controller[1].replaceAll("_", "-")}:${short}`)
  }
  const missing = [...found].filter((name) => !(name in declared))
  assert.deepEqual(missing, [], "dispatched but not declared with `event`")
})

test("only the lazily loaded connect events are internal", () => {
  const internal = Object.entries(declared).filter(([, event]) => event.internal).map(([name]) => name)
  assert.deepEqual(internal.sort(), ["lc-emoji-picker:connect", "lc-search:connect"])
})
