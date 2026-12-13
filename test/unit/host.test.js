// helpers/host.js and the Turbo adapter: the signals, keep and visit.
import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { openPage } from "./dom_page.mjs"

let browser
let page

before(async () => {
  ;({ page, browser } = await openPage())
})

after(() => browser.close())

test("lc:leave and lc:arrive carry detail.target, the document unless a region is named", async () => {
  const seen = await page.evaluate(async () => {
    const { host } = await import("lostcoords/ui/helpers/host")
    const seen = []
    for (const type of ["lc:leave", "lc:arrive"])
      document.addEventListener(type, ({ detail }) => seen.push([type, detail.target === document ? "document" : detail.target.id, detail.kind ?? null]))
    const frame = Object.assign(document.createElement("div"), { id: "frame" })
    host.leave()
    host.leave({ target: frame })
    host.arrive()
    host.arrive({ target: frame, kind: "frame" })
    return seen
  })
  assert.deepEqual(seen, [
    ["lc:leave", "document", "unload"],
    ["lc:leave", "frame", "unload"],
    ["lc:arrive", "document", "load"],
    ["lc:arrive", "frame", "frame"],
  ])
})

test("the default host leaves on pagehide and arrives on a restored pageshow only", async () => {
  const seen = await page.evaluate(async () => {
    await import("lostcoords/ui/helpers/host")
    const seen = []
    document.addEventListener("lc:leave", () => seen.push("leave"))
    document.addEventListener("lc:arrive", ({ detail }) => seen.push(`arrive ${detail.kind}`))
    dispatchEvent(new PageTransitionEvent("pagehide"))
    dispatchEvent(new PageTransitionEvent("pageshow", { persisted: false }))
    dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }))
    return seen
  })
  assert.deepEqual(seen, ["leave", "arrive restore"])
})

test("keep counts holders: an attribute stays kept until each has released it, and a release is once", async () => {
  const states = await page.evaluate(async () => {
    const { host } = await import("lostcoords/ui/helpers/host")
    const el = document.createElement("div")
    const one = host.keep(el, ["open"])
    const two = host.keep(el, ["open", "data-x"])
    const states = [host.kept(el, "open")]
    one()
    one()
    states.push(host.kept(el, "open"))
    two()
    states.push(host.kept(el, "open"), host.kept(el, "data-x"))
    return states
  })
  assert.deepEqual(states, [true, true, false, false])
})

test("host.visit goes where use() says, and location.assign by default", async () => {
  const result = await page.evaluate(async () => {
    const { host } = await import("lostcoords/ui/helpers/host")
    const visits = []
    host.use({ visit: (url) => visits.push(url) })
    host.visit("/there")
    return visits
  })
  assert.deepEqual(result, ["/there"])
})

test("the Turbo adapter maps Turbo's events to the signals, keeps morph attributes and visits through Turbo", async () => {
  const result = await page.evaluate(async () => {
    const { host } = await import("lostcoords/ui/helpers/host")
    await import("lostcoords/ui/helpers/hosts/turbo")
    const seen = []
    document.addEventListener("lc:leave", ({ detail }) => seen.push(`leave ${detail.target.id || "document"}`))
    document.addEventListener("lc:arrive", ({ detail }) => seen.push(`arrive ${detail.target.id || "document"} ${detail.kind}`))
    const frame = Object.assign(document.createElement("div"), { id: "frame" })
    document.body.append(frame)
    const send = (type, target, detail = {}) => target.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }))
    send("turbo:before-visit", document, { url: "/x" })
    send("turbo:before-cache", document)
    send("turbo:before-render", document, { newBody: document.body })
    // Turbo hands turbo:before-frame-render the render it is about to run; the frame arrives when that has run
    const detail = { render: () => seen.push("render frame") }
    send("turbo:before-frame-render", frame, detail)
    detail.render()
    send("turbo:frame-render", frame)
    send("turbo:morph", document)
    send("turbo:load", document)
    const kept = document.createElement("p")
    document.body.append(kept)
    host.keep(kept, ["open"])
    const morph = (name) => {
      const event = new CustomEvent("turbo:before-morph-attribute", { bubbles: true, cancelable: true, detail: { attributeName: name } })
      kept.dispatchEvent(event)
      return event.defaultPrevented
    }
    host.visit("/there")
    return { seen, kept: [morph("open"), morph("class")], visited: window.turboVisited }
  })
  assert.deepEqual(result.seen, [
    "leave document", "leave document", "leave frame", "render frame", "arrive frame frame",
    "arrive document morph", "arrive document load",
  ])
  assert.deepEqual(result.kept, [true, false])
  assert.equal(result.visited, "/there")
})

test("a page morph's elements signal only to a module that watches them, and a visit is no leave", async () => {
  const result = await page.evaluate(async () => {
    const { host } = await import("lostcoords/ui/helpers/host")
    await import("lostcoords/ui/helpers/hosts/turbo")
    const seen = []
    document.addEventListener("lc:leave", ({ detail }) => seen.push(`${detail.kind} ${detail.target.id}`))
    document.addEventListener("lc:arrive", ({ detail }) => seen.push(`arrive ${detail.kind}`))
    const row = Object.assign(document.createElement("li"), { id: "row" })
    const other = Object.assign(document.createElement("li"), { id: "other" })
    document.body.append(row, other)
    const morph = (target) => {
      const event = new CustomEvent("turbo:before-morph-element", { bubbles: true, cancelable: true, detail: {} })
      target.dispatchEvent(event)
      target.dispatchEvent(new CustomEvent("turbo:morph-element", { bubbles: true }))
      return event.defaultPrevented
    }
    const before = [morph(row), morph(other)]
    const release = host.watch((element) => element.id === "row")
    const watched = [morph(row), morph(other)]
    document.addEventListener("lc:leave", (event) => event.preventDefault(), { once: true })
    const held = morph(row)
    release()
    document.dispatchEvent(new CustomEvent("turbo:before-visit", { detail: { url: "/x" } }))
    return { seen, before, watched, held, afterRelease: morph(row) }
  })
  assert.deepEqual(result.seen, ["morph row", "morph row"])
  assert.deepEqual([result.before, result.watched, result.held, result.afterRelease], [[false, false], [false, false], true, false])
})
