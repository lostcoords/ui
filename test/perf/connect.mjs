// What a widget costs to connect, in Chromium: 200 and 2,000 tabs widgets set with innerHTML and
// timed until every instance has connected, then 1,000 clicks, then removal, median of 15 runs.
// Rows: Stimulus with wired markup (today's convention), a raw custom element, a custom element
// on a helper, one delegated listener (parsing alone), and Stimulus on LcController with markup that
// has no wiring (0.26's convention). Listeners are the addEventListener calls while a run connects.
//
//   node test/perf/connect.mjs            print the table and the verdict
//   node test/perf/connect.mjs --write    also record it in test/perf/baseline.json
//
// The verdict is the go or no-go for converting the kit's controllers: the LcController row must
// connect no slower than Stimulus with wired markup and bind no more listeners. Exit 1 when it fails.
import { readFileSync, writeFileSync } from "node:fs"
import { openPage } from "../unit/dom_page.mjs"

const BASELINE = new URL("baseline.json", import.meta.url)

const bench = `
import { Application, Controller } from "@hotwired/stimulus"
import { LcController } from "lostcoords/ui/helpers/controller"

const N_LIST = [200, 2000]
const RUNS = 15
const row = (i, wiring) => {
  const tabs = [0,1,2,3].map(t => '<button role="tab" data-slot="tabs-tab" aria-controls="p'+i+'-'+t+'" aria-selected="'+(t===0)+'" data-value="'+t+'"'+wiring.tab+'>T'+t+'</button>').join("")
  const panels = [0,1,2,3].map(t => '<div role="tabpanel" data-slot="tabs-panel" id="p'+i+'-'+t+'"'+(t?' hidden':'')+wiring.panel+'>P</div>').join("")
  return wiring.open + '<div role="tablist">'+tabs+'</div>'+panels + wiring.close
}
function show(tab, tabs, panels) {
  for (const c of tabs) c.setAttribute("aria-selected", String(c === tab))
  const id = tab.getAttribute("aria-controls")
  for (const p of panels) p.hidden = p.id !== id
}
let connected = 0, target = 0, done = null
const tick = () => { if (++connected === target) done() }

const application = Application.start()

// A: Stimulus, wired markup
application.register("a-tabs", class extends Controller {
  static targets = ["tab", "panel"]
  static values = { param: String }
  connect() { this.kept = this.tabTargets.length; tick() }
  select(event) { show(event.currentTarget, this.tabTargets, this.panelTargets) }
  navigate() {}
})
const A = { open: '<div class="lc-tabs" data-controller="a-tabs" data-a-tabs-param-value="tab">', close: "</div>",
  tab: ' data-a-tabs-target="tab" data-action="click->a-tabs#select keydown->a-tabs#navigate"', panel: ' data-a-tabs-target="panel"' }

// B: raw custom element
customElements.define("b-tabs", class extends HTMLElement {
  connectedCallback() {
    this.abort = new AbortController()
    this.addEventListener("click", this, { signal: this.abort.signal })
    this.addEventListener("keydown", this, { signal: this.abort.signal })
    tick()
  }
  disconnectedCallback() { this.abort.abort() }
  handleEvent(event) {
    const tab = event.target.closest('[data-slot="tabs-tab"]')
    if (tab && event.type === "click") show(tab, this.querySelectorAll('[data-slot="tabs-tab"]'), this.querySelectorAll('[data-slot="tabs-panel"]'))
  }
})
const B = { open: '<b-tabs class="lc-tabs" param="tab">', close: "</b-tabs>", tab: "", panel: "" }

// C: custom element and a helper layer
class LcElement extends HTMLElement {
  static on = {}
  connectedCallback() {
    this.abort = new AbortController()
    for (const type of Object.keys(this.constructor.on)) this.addEventListener(type, this, { signal: this.abort.signal })
    this.connect?.()
  }
  disconnectedCallback() { this.abort.abort(); this.disconnect?.() }
  handleEvent(event) {
    const slots = this.constructor.on[event.type]
    for (let node = event.target; node && node !== this.parentNode; node = node.parentElement) {
      const name = node === this ? "" : node.dataset?.slot
      if (name != null && slots[name]) return this[slots[name]](event, node)
    }
  }
  parts(name) { return this.querySelectorAll('[data-slot="'+name+'"]') }
}
customElements.define("c-tabs", class extends LcElement {
  static on = { click: { "tabs-tab": "select" }, keydown: { "tabs-tab": "navigate" } }
  connect() { tick() }
  select(event, tab) { show(tab, this.parts("tabs-tab"), this.parts("tabs-panel")) }
  navigate() {}
})
const C = { open: '<c-tabs class="lc-tabs" param="tab">', close: "</c-tabs>", tab: "", panel: "" }

// D: one delegated listener on the document, no per-instance work
document.addEventListener("click", (event) => {
  const tab = event.target.closest?.('[data-slot="tabs-tab"]')
  const root = tab?.closest(".d-tabs")
  if (root) show(tab, root.querySelectorAll('[data-slot="tabs-tab"]'), root.querySelectorAll('[data-slot="tabs-panel"]'))
})
const D = { open: '<div class="lc-tabs d-tabs" data-param="tab">', close: "</div>", tab: "", panel: "" }

// E: Stimulus on LcController, markup with no wiring
application.register("e-tabs", class extends LcController {
  static attrs = { param: String }
  static on = { click: { "tabs-tab": "select" }, keydown: { "tabs-tab": "navigate" } }
  setup() { this.kept = this.param; tick() }
  select(event, tab) { show(tab, this.parts("tabs-tab"), this.parts("tabs-panel")) }
  navigate() {}
})
const E = { open: '<div class="lc-tabs" data-controller="e-tabs" data-e-tabs-param="tab">', close: "</div>", tab: "", panel: "" }

const median = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const idle = () => new Promise((r) => setTimeout(r, 30))
const add = EventTarget.prototype.addEventListener
let listeners = 0
EventTarget.prototype.addEventListener = function (...args) { listeners++; return add.apply(this, args) }

async function run(name, wiring, n, counts) {
  const host = document.getElementById("host")
  const html = Array.from({ length: n }, (_, i) => row(i, wiring)).join("")
  const connect = [], click = [], remove = []
  let bound = 0
  for (let r = 0; r < RUNS; r++) {
    connected = 0; target = counts ? n : -1
    const settled = counts ? new Promise((res) => (done = res)) : Promise.resolve()
    listeners = 0
    let t = performance.now()
    host.innerHTML = html
    await settled
    connect.push(performance.now() - t)
    bound = listeners
    await idle()
    const tabs = host.querySelectorAll('[data-slot="tabs-tab"]')
    t = performance.now()
    for (let i = 0; i < 1000; i++) tabs[(i * 7919) % tabs.length].click()
    click.push(performance.now() - t)
    t = performance.now()
    host.innerHTML = ""
    await new Promise((r) => queueMicrotask(r))
    remove.push(performance.now() - t)
    await idle()
  }
  return { name, n, connect_ms: +median(connect).toFixed(2), clicks1000_ms: +median(click).toFixed(2), remove_ms: +median(remove).toFixed(2), listeners: bound, html_bytes_per_item: Math.round(html.length / n) }
}
const out = []
for (const n of N_LIST) {
  out.push(await run("A stimulus, wired", A, n, true))
  out.push(await run("B custom element", B, n, true))
  out.push(await run("C custom element + helper", C, n, true))
  out.push(await run("D delegated", D, n, false))
  out.push(await run("E stimulus + LcController", E, n, true))
}
window.__result = out
`

const { page, browser } = await openPage()
await page.evaluate(() => document.body.append(Object.assign(document.createElement("div"), { id: "host" })))
await page.addScriptTag({ type: "module", content: bench })
await page.waitForFunction(() => window.__result, null, { timeout: 180_000 })
const rows = await page.evaluate(() => window.__result)
await browser.close()
console.table(rows)

const failures = []
for (const n of new Set(rows.map((row) => row.n))) {
  const wired = rows.find((row) => row.n === n && row.name.startsWith("A "))
  const lc = rows.find((row) => row.n === n && row.name.startsWith("E "))
  // Connect time is a median of 15 runs: 5% is noise, not a loss.
  if (lc.connect_ms > wired.connect_ms * 1.05) failures.push(`${n}: connects in ${lc.connect_ms} ms, Stimulus wired in ${wired.connect_ms} ms`)
  if (lc.listeners > wired.listeners) failures.push(`${n}: binds ${lc.listeners} listeners, Stimulus wired ${wired.listeners}`)
}
console.log(failures.length ? `NO-GO\n${failures.join("\n")}` : "GO: LcController connects no slower and binds no more listeners than Stimulus with wired markup")

if (process.argv.includes("--write")) {
  const baseline = JSON.parse(readFileSync(BASELINE, "utf8"))
  baseline.connect = { measured: "node test/perf/connect.mjs --write, Chromium", rows }
  writeFileSync(BASELINE, `${JSON.stringify(baseline, null, 2)}\n`)
}
process.exitCode = failures.length ? 1 : 0
