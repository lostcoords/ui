// position() from helpers/place.js, run by node's own test runner: node --test test/unit/
//
// The geometry is a pure function of rectangles, so it needs no DOM.
import assert from "node:assert/strict"
import { describe, test } from "node:test"
import { register } from "node:module"

// place.js imports its siblings the way the browser does, by the importmap's names.
const helpers = new URL("../../packages/ui/js/helpers/", import.meta.url).href
register(
  `data:text/javascript,${encodeURIComponent(`
    export const resolve = (specifier, context, next) =>
      specifier.startsWith("lostcoords/ui/helpers/")
        ? next(${JSON.stringify(helpers)} + specifier.slice(22) + ".js", context)
        : next(specifier, context)
  `)}`,
)
const { position } = await import("../../packages/ui/js/helpers/place.js")

const bounds = { top: 0, left: 0, right: 1000, bottom: 800 }
const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height })
const panel = { width: 200, height: 100 }
const at = (anchor, options = {}) => position({ anchor, bounds, ...panel, ...options })

describe("position", () => {
  const anchor = rect(400, 300, 100, 40)

  test("a panel opens below its anchor, its end edge on the anchor's", () => {
    assert.deepEqual(at(anchor), { side: "bottom", left: 300, top: 344, maxHeight: 448 })
  })

  test("align lines the panel up along the anchor's edge", () => {
    assert.equal(at(anchor, { align: "start" }).left, 400)
    assert.equal(at(anchor, { align: "center" }).left, 350)
  })

  test("start and end follow the writing direction", () => {
    assert.equal(at(anchor, { align: "start", rtl: true }).left, 300)
    assert.equal(at(anchor, { align: "end", rtl: true }).left, 400)
  })

  test("side: top opens above, by the offset", () => {
    assert.deepEqual(at(anchor, { side: "top", offset: 8 }), { side: "top", left: 300, top: 192, maxHeight: 284 })
  })

  test("reach chooses the side for the tallest content, so shorter content keeps it", () => {
    const tight = rect(400, 560, 100, 40)
    assert.equal(at(tight, { height: 60 }).side, "bottom")
    assert.equal(at(tight, { height: 60, reach: 320 }).side, "top")
    assert.equal(at(tight, { height: 160, reach: 320 }).side, "top")
  })

  test("a panel that doesn't fit below flips above", () => {
    assert.deepEqual(at(rect(400, 740, 100, 40)), { side: "top", left: 300, top: 636, maxHeight: 728 })
  })

  test("a panel taller than the room on its side is capped at that room, and scrolls", () => {
    const tall = position({ anchor: rect(400, 380, 100, 40), bounds, width: 200, height: 700 })
    assert.deepEqual(tall, { side: "bottom", left: 300, top: 424, maxHeight: 368 })
  })

  test("a panel that fits on neither side takes the side with more room", () => {
    const tall = position({ anchor: rect(400, 600, 100, 40), bounds, width: 200, height: 700 })
    assert.deepEqual(tall, { side: "top", left: 300, top: 8, maxHeight: 588 })
  })

  test("a floor above the bottom of the screen flips the panel sooner", () => {
    const floored = position({ anchor: rect(400, 600, 100, 40), bounds: { ...bounds, bottom: 700 }, ...panel })
    assert.equal(floored.side, "top")
  })

  test("the panel keeps a margin from the edges of the screen", () => {
    assert.equal(at(rect(20, 300, 40, 40)).left, 8)
    assert.equal(at(rect(960, 300, 40, 40), { align: "start" }).left, 792)
  })

  test("left and right open beside the anchor and centre along it", () => {
    assert.deepEqual(at(anchor, { side: "right", align: "center" }), { side: "right", left: 504, top: 270, maxHeight: null })
    assert.deepEqual(at(anchor, { side: "left", align: "start" }), { side: "left", left: 196, top: 300, maxHeight: null })
  })
})
