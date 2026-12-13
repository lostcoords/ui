// The drag arithmetic of helpers/reorder.js, run by node's own test runner: node --test test/unit/
import assert from "node:assert/strict"
import { describe, test } from "node:test"
import {
  edgeSpeed,
  landingAcross,
  nearestIndex,
  placeAround,
  shiftAcross,
  shiftFor,
  slotIndex,
} from "../../packages/ui/js/helpers/reorder.js"

// Four 60px rows, 2px apart: centres at 30, 92, 154 and 216.
const centres = [30, 92, 154, 216]

describe("slotIndex", () => {
  test("an item stays where it started until its centre passes a neighbour's", () => {
    assert.equal(slotIndex(centres, 1, 92), 1)
    assert.equal(slotIndex(centres, 1, 150), 1)
    assert.equal(slotIndex(centres, 1, 155), 2)
    assert.equal(slotIndex(centres, 1, 29), 0)
  })

  test("a centre held against the list's end has reached the end item's, which is as far as it goes", () => {
    // Equal-height rows: the dragged row at the very top has its centre on the first row's.
    assert.equal(slotIndex(centres, 1, 30), 0)
    assert.equal(slotIndex(centres, 2, 216), 3)
    assert.equal(slotIndex(centres, 1, 92), 1)
  })

  test("a centre a fraction of a pixel short of the end item's has reached it", () => {
    assert.equal(slotIndex(centres, 2, 215.7), 3)
    assert.equal(slotIndex(centres, 1, 30.3), 0)
    assert.equal(slotIndex(centres, 1, 153), 1)
  })

  test("past the last centre it lands at the end, before the first at the start", () => {
    assert.equal(slotIndex(centres, 0, 400), 3)
    assert.equal(slotIndex(centres, 3, -50), 0)
  })
})

describe("shiftFor", () => {
  test("the items an item passes going down step up by its slot, and the rest stay", () => {
    assert.deepEqual(
      [0, 1, 2, 3].map((index) => shiftFor(index, 0, 2, 62)),
      [0, -62, -62, 0],
    )
  })

  test("going up they step down", () => {
    assert.deepEqual(
      [0, 1, 2, 3].map((index) => shiftFor(index, 3, 1, 62)),
      [0, 62, 62, 0],
    )
  })
})

describe("edgeSpeed", () => {
  test("nothing scrolls away from the edges", () => {
    assert.equal(edgeSpeed(400, 0, 800), 0)
  })

  test("near an edge it scrolls towards it, fastest at the edge", () => {
    assert.equal(edgeSpeed(0, 0, 800), -16)
    assert.equal(edgeSpeed(24, 0, 800), -8)
    assert.equal(edgeSpeed(800, 0, 800), 16)
    assert.equal(edgeSpeed(900, 0, 800), 16)
  })

  test("a short scroller keeps a middle third that doesn't scroll", () => {
    assert.equal(edgeSpeed(60, 0, 90), 0)
    assert.equal(edgeSpeed(0, 0, 90), -16)
  })
})

describe("placeAround", () => {
  const items = ["a", "b", "c", "d"]

  test("moving up, the items between go after it", () => {
    assert.deepEqual(placeAround(items, 3, 1), { after: ["b", "c"] })
  })

  test("moving down, they go before it", () => {
    assert.deepEqual(placeAround(items, 0, 2), { before: ["b", "c"] })
  })

  test("staying put moves nothing", () => {
    assert.deepEqual(placeAround(items, 2, 2), {})
  })
})

// Chips along a line that wraps: 60px, 100px and 40px wide on the first line, 8px apart, and an
// 80px one on the second, each 32px tall with 8px between the lines.
const chips = [
  { left: 0, top: 0, width: 60, height: 32 },
  { left: 68, top: 0, width: 100, height: 32 },
  { left: 176, top: 0, width: 40, height: 32 },
  { left: 0, top: 40, width: 80, height: 32 },
]

describe("nearestIndex", () => {
  test("the item whose centre is nearest, on its line or the next", () => {
    assert.equal(nearestIndex(chips, 30, 16), 0)
    assert.equal(nearestIndex(chips, 110, 10), 1)
    assert.equal(nearestIndex(chips, 230, 16), 2)
    assert.equal(nearestIndex(chips, 50, 60), 3)
  })
})

describe("shiftAcross", () => {
  test("on the line, the items passed step back by the held item's slot", () => {
    assert.deepEqual(shiftAcross(1, 0, 2, chips, 68), { x: -68, y: 0 })
    assert.deepEqual(shiftAcross(2, 0, 2, chips, 68), { x: -68, y: 0 })
    assert.deepEqual(shiftAcross(0, 2, 0, chips, 48), { x: 48, y: 0 })
    assert.deepEqual(shiftAcross(2, 0, 1, chips, 68), { x: 0, y: 0 })
  })

  test("right to left, they step the other way", () => {
    assert.deepEqual(shiftAcross(1, 0, 2, chips, 68, true), { x: 68, y: 0 })
    assert.deepEqual(shiftAcross(0, 2, 0, chips, 48, true), { x: -48, y: 0 })
  })

  test("an item at the start of a line steps onto the line before, into its neighbour's place", () => {
    assert.deepEqual(shiftAcross(3, 0, 3, chips, 68), { x: 176, y: -40 })
    assert.deepEqual(shiftAcross(2, 3, 2, chips, 88), { x: -176, y: 40 })
  })
})

describe("landingAcross", () => {
  test("moving on, the held item ends where the item it took the place of ended", () => {
    assert.deepEqual(landingAcross(0, 2, chips), { left: 156, top: 0 })
    assert.deepEqual(landingAcross(2, 0, chips), { left: 0, top: 0 })
    assert.deepEqual(landingAcross(0, 3, chips), { left: 20, top: 40 })
  })

  test("right to left, it ends at the other side", () => {
    assert.deepEqual(landingAcross(0, 2, chips, true), { left: 176, top: 0 })
    assert.deepEqual(landingAcross(2, 0, chips, true), { left: 20, top: 0 })
  })
})
