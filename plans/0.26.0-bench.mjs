import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
const require = createRequire(`${process.cwd()}/package.json`)
const { chromium, webkit, firefox } = require("playwright")
const stimulus = readFileSync(process.argv[2], "utf8").replace(/^export \{[^}]*\};?\s*$/m, "")
const engine = { chromium, webkit, firefox }[process.argv[3] ?? "chromium"]

const test = `
const N_LIST = [200, 2000]
const RUNS = 15
const row = (i, wiring) => {
  const tabs = [0,1,2,3].map(t => '<button role="tab" data-slot="tabs-tab" aria-controls="p'+i+'-'+t+'" aria-selected="'+(t===0)+'" data-value="'+t+'"'+wiring.tab+'>T'+t+'</button>').join("")
  const panels = [0,1,2,3].map(t => '<div role="tabpanel" data-slot="tabs-panel" id="p'+i+'-'+t+'"'+(t?' hidden':'')+wiring.panel+'>P</div>').join("")
  return wiring.open + '<div role="tablist">'+tabs+'</div>'+panels + wiring.close
}
function show(root, tab, tabs, panels) {
  for (const c of tabs) c.setAttribute("aria-selected", String(c === tab))
  const id = tab.getAttribute("aria-controls")
  for (const p of panels) p.hidden = p.id !== id
}
let connected = 0, target = 0, done = null
const tick = () => { if (++connected === target) done() }

// A: Stimulus
const application = Application.start()
application.register("lc-tabs", class extends Controller {
  static targets = ["tab", "panel"]
  static values = { param: String }
  connect() { this.kept = this.tabTargets.length; tick() }
  select(event) { show(this.element, event.currentTarget, this.tabTargets, this.panelTargets) }
  navigate(event) {}
})
const A = { open: '<div class="lc-tabs" data-controller="lc-tabs" data-lc-tabs-param-value="tab">', close: "</div>",
  tab: ' data-lc-tabs-target="tab" data-action="click->lc-tabs#select keydown->lc-tabs#navigate"', panel: ' data-lc-tabs-target="panel"' }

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
    if (tab && event.type === "click") show(this, tab, this.querySelectorAll('[data-slot="tabs-tab"]'), this.querySelectorAll('[data-slot="tabs-panel"]'))
  }
})
const B = { open: '<b-tabs class="lc-tabs" param="tab">', close: "</b-tabs>", tab: "", panel: "" }

// C: custom element + helper layer (parts, typed attributes, on map, AbortController)
class LcElement extends HTMLElement {
  static on = {}
  static attrs = {}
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
  part(name) { return this.querySelector('[data-slot="'+name+'"]') }
  parts(name) { return this.querySelectorAll('[data-slot="'+name+'"]') }
  attr(name) { const kind = this.constructor.attrs[name]; const raw = this.getAttribute(name); return kind === Boolean ? raw !== null : kind === Number ? Number(raw) : raw }
  emit(name, detail) { return this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, cancelable: true })) }
}
customElements.define("c-tabs", class extends LcElement {
  static attrs = { param: String }
  static on = { click: { "tabs-tab": "select" }, keydown: { "tabs-tab": "navigate" } }
  connect() { tick() }
  select(event, tab) { show(this, tab, this.parts("tabs-tab"), this.parts("tabs-panel")) }
  navigate() {}
})
const C = { open: '<c-tabs class="lc-tabs" param="tab">', close: "</c-tabs>", tab: "", panel: "" }

// D: one delegated listener on the document, no per-instance work
document.addEventListener("click", (event) => {
  const tab = event.target.closest?.('[data-slot="tabs-tab"]')
  const root = tab?.closest(".d-tabs")
  if (root) show(root, tab, root.querySelectorAll('[data-slot="tabs-tab"]'), root.querySelectorAll('[data-slot="tabs-panel"]'))
})
const D = { open: '<div class="lc-tabs d-tabs" data-param="tab">', close: "</div>", tab: "", panel: "" }

const median = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const idle = () => new Promise((r) => setTimeout(r, 30))
async function run(name, wiring, n, counts) {
  const host = document.getElementById("host")
  const html = Array.from({ length: n }, (_, i) => row(i, wiring)).join("")
  const connect = [], click = [], remove = []
  for (let r = 0; r < RUNS; r++) {
    connected = 0; target = counts ? n : -1
    const settled = counts ? new Promise((res) => (done = res)) : Promise.resolve()
    let t = performance.now()
    host.innerHTML = html
    await settled
    connect.push(performance.now() - t)
    await idle()
    const tabs = host.querySelectorAll('[data-slot="tabs-tab"]')
    t = performance.now()
    for (let i = 0; i < 1000; i++) tabs[(i * 7919) % tabs.length].click()
    click.push(performance.now() - t)
    t = performance.now()
    host.innerHTML = ""
    await Promise.resolve(); await new Promise((r) => queueMicrotask(r))
    remove.push(performance.now() - t)
    await idle()
  }
  return { name, n, connect_ms: +median(connect).toFixed(2), clicks1000_ms: +median(click).toFixed(2), remove_ms: +median(remove).toFixed(2), html_bytes_per_item: Math.round(html.length / n) }
}
const out = []
for (const n of N_LIST) {
  out.push(await run("A stimulus", A, n, true))
  out.push(await run("B custom element", B, n, true))
  out.push(await run("C custom element + helper", C, n, true))
  out.push(await run("D delegated", D, n, false))
}
window.__result = out
`
const browser = await engine.launch()
const page = await browser.newPage()
page.on("pageerror", (e) => console.error("pageerror", e.message))
await page.setContent('<!doctype html><html><body><div id="host"></div></body></html>')
await page.addScriptTag({ type: "module", content: stimulus + "\n" + test })
await page.waitForFunction(() => window.__result, null, { timeout: 120000 })
console.table(await page.evaluate(() => window.__result))
await browser.close()
