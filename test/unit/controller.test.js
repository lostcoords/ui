// LcController (helpers/controller.js) in a browser page: attrs, the on map, parts, nesting,
// listen, keepAttributes and pageLeaving. Stimulus is the real one.
import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { openPage } from "./dom_page.mjs"

let browser
let page

before(async () => {
  ;({ page, browser } = await openPage())
  await page.evaluate(async () => {
    const { Application } = await import("@hotwired/stimulus")
    window.LcController = (await import("lostcoords/ui/helpers/controller")).LcController
    window.host = (await import("lostcoords/ui/helpers/host")).host
    window.application = Application.start()
    window.mount = async (html) => {
      document.body.innerHTML = html
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    window.nextTick = () => new Promise((resolve) => setTimeout(resolve, 20))
  })
})

after(() => browser.close())

const run = (fn, ...args) => page.evaluate(fn, ...args)

test("an attr reads its plain attribute: String, Number, Boolean, kebab-cased, with defaults", async () => {
  const read = await run(async () => {
    window.application.register("lc-a", class extends LcController {
      static attrs = {
        src: String, errorText: String, size: Number, multiple: Boolean,
        param: { type: String, default: "q" }, limit: { type: Number, default: 12 }, open: { type: Boolean, default: true },
      }
    })
    await mount(`<div data-controller="lc-a" data-lc-a-src="/x" data-lc-a-error-text="Oops" data-lc-a-size="3"
      data-lc-a-multiple="" data-lc-a-open="false"></div>
      <div id="bare" data-controller="lc-a"></div>`)
    const get = (el) => {
      const c = application.getControllerForElementAndIdentifier(el, "lc-a")
      return { src: c.src, errorText: c.errorText, size: c.size, multiple: c.multiple, param: c.param, limit: c.limit, open: c.open }
    }
    return [get(document.querySelector("[data-controller]")), get(document.getElementById("bare"))]
  })
  assert.deepEqual(read[0], { src: "/x", errorText: "Oops", size: 3, multiple: true, param: "q", limit: 12, open: false })
  assert.deepEqual(read[1], { src: "", errorText: "", size: 0, multiple: false, param: "q", limit: 12, open: true })
})

test("an attr that is already a member raises when the controller is registered", async () => {
  const message = await run(async () => {
    try {
      application.register("lc-b", class extends LcController {
        static attrs = { error: String }
        get error() { return "mine" }
      })
      return null
    } catch (error) {
      return error.message
    }
  })
  assert.match(message, /lc-b: attr "error" is already a member/)
})

test("an on entry that names no method raises", async () => {
  const message = await run(() => {
    try {
      application.register("lc-c", class extends LcController {
        static on = { click: { x: "missing" } }
      })
      return null
    } catch (error) {
      return error.message
    }
  })
  assert.match(message, /names missing, which is no method/)
})

test("a subclass's on and attrs add to its parent's, and read the subclass's own attribute names", async () => {
  const result = await run(async () => {
    class Base extends LcController {
      static attrs = { src: String }
      static on = { click: { "x-one": "one" } }
      one() { (window.log ??= []).push("one") }
    }
    class Child extends Base {
      static attrs = { limit: { type: Number, default: 5 } }
      static on = { click: { "x-two": "two" }, input: { "x-one": "typed" } }
      two() { window.log.push("two") }
      typed() { window.log.push("typed") }
    }
    window.log = []
    application.register("currency-picker", Child)
    await mount(`<div data-controller="currency-picker" data-currency-picker-src="/c">
      <b data-slot="x-one"></b><i data-slot="x-two"></i></div>`)
    const c = application.getControllerForElementAndIdentifier(document.querySelector("div"), "currency-picker")
    document.querySelector("b").click()
    document.querySelector("i").click()
    document.querySelector("b").dispatchEvent(new Event("input", { bubbles: true }))
    return { log: window.log, src: c.src, limit: c.limit }
  })
  assert.deepEqual(result, { log: ["one", "two", "typed"], src: "/c", limit: 5 })
})

test("a part in a nested controller of the same kind stays the inner one's", async () => {
  const result = await run(async () => {
    window.heard = []
    application.register("lc-list", class extends LcController {
      static on = { click: { "list-item": "pick", "": "root" } }
      pick(event, part) { heard.push(`${this.element.id}:${part.id}`) }
      root(event) { heard.push(`${this.element.id}:root`) }
    })
    await mount(`<div id="outer" data-controller="lc-list">
      <p id="a" data-slot="list-item">
        <div id="inner" data-controller="lc-list"><p id="b" data-slot="list-item"></p></div>
      </p></div>`)
    document.getElementById("b").click()
    document.getElementById("a").click()
    const outer = application.getControllerForElementAndIdentifier(document.getElementById("outer"), "lc-list")
    return { heard, outerParts: outer.parts("list-item").map((el) => el.id), outerPart: outer.part("list-item").id, none: outer.part("nope") }
  })
  // b is the inner list's: the inner hears it, and the outer's own entry hears what reaches it.
  assert.deepEqual(result.heard, ["inner:b", "outer:root", "outer:a"])
  assert.deepEqual(result.outerParts, ["a"])
  assert.equal(result.outerPart, "a")
  assert.equal(result.none, null)
})

test("close and invalid from a part are heard, as they don't bubble", async () => {
  const heard = await run(async () => {
    window.heard = []
    application.register("lc-d", class extends LcController {
      static on = { close: { "d-dialog": "closed" }, invalid: { "d-input": "bad" } }
      closed() { heard.push("close") }
      bad() { heard.push("invalid") }
    })
    await mount(`<div data-controller="lc-d"><dialog data-slot="d-dialog" open></dialog>
      <form><input data-slot="d-input" required></form></div>`)
    document.querySelector("dialog").close()
    document.querySelector("input").reportValidity()
    await nextTick()
    return heard
  })
  assert.deepEqual(heard.sort(), ["close", "invalid"])
})

test("listen and the on map are removed on disconnect, and setup and teardown run in order", async () => {
  const result = await run(async () => {
    window.log = []
    application.register("lc-e", class extends LcController {
      static on = { click: { "": "clicked" } }
      clicked() { log.push("click") }
      setup() { log.push("setup"); this.listen(document, "x-ping", () => log.push("ping")) }
      teardown() { log.push("teardown"); document.dispatchEvent(new Event("x-ping")) }
    })
    await mount(`<div id="e" data-controller="lc-e"></div>`)
    const el = document.getElementById("e")
    document.dispatchEvent(new Event("x-ping"))
    el.click()
    el.remove()
    await nextTick()
    document.dispatchEvent(new Event("x-ping"))
    el.click()
    return log
  })
  // teardown's own ping is not heard: the listeners are gone before it runs.
  assert.deepEqual(result, ["setup", "ping", "click", "teardown"])
})

test("pageLeaving runs on a page's lc:leave and not on a region's", async () => {
  const result = await run(async () => {
    window.log = []
    application.register("lc-f", class extends LcController {
      pageLeaving() { log.push("leaving") }
    })
    application.register("lc-g", class extends LcController {})
    await mount(`<div data-controller="lc-f"></div>`)
    host.leave({ target: document.body })
    host.leave()
    await mount(``)
    host.leave()
    return { log }
  })
  assert.deepEqual(result.log, ["leaving"])
})

test("keepAttributes holds an attribute through host.kept until the controller disconnects", async () => {
  const result = await run(async () => {
    application.register("lc-h", class extends LcController {
      setup() { this.keepAttributes([this.element, this.part("h-panel")], ["open", "data-x"]) }
    })
    await mount(`<div id="h" data-controller="lc-h"><i data-slot="h-panel"></i></div>`)
    const root = document.getElementById("h")
    const panel = root.querySelector("i")
    const held = [host.kept(root, "open"), host.kept(panel, "data-x"), host.kept(root, "class")]
    root.remove()
    await nextTick()
    return { held, after: [host.kept(root, "open"), host.kept(panel, "data-x")] }
  })
  assert.deepEqual(result.held, [true, true, false])
  assert.deepEqual(result.after, [false, false])
})

test("a controller registered after its element is on the page has its attrs and listeners at connect", async () => {
  const seen = await run(async () => {
    await mount(`<div id="late" data-controller="lc-late" data-lc-late-size="4"><i data-slot="hit"></i></div>`)
    const sizes = []
    window.application.register("lc-late", class extends LcController {
      static attrs = { size: Number }
      static on = { click: { hit: "hit" } }
      setup() {
        sizes.push(this.size)
      }
      hit() {
        sizes.push("hit")
      }
    })
    await nextTick()
    document.querySelector("[data-slot=hit]").click()
    return sizes
  })
  assert.deepEqual(seen, [4, "hit"])
})
