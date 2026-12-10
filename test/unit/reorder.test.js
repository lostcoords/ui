// The drag arithmetic of helpers/reorder.js, run by node's own test runner: node --test test/unit/
import assert from "node:assert/strict"
import { describe, test } from "node:test"
import {
  edgeSpeed,
  placeAround,
  shiftFor,
  slotIndex,
} from "../../app/javascript/lostcoords/ui/helpers/reorder.js"

// Four 60px rows, 2px apart: centres at 30, 92, 154 and 216.
const centres = [30, 92, 154, 216]

describe("slotIndex", () => {
  test("an item stays where it started until its centre passes a neighbour's", () => {
    assert.equal(slotIndex(centres, 1, 92), 1)
    assert.equal(slotIndex(centres, 1, 150), 1)
    assert.equal(slotIndex(centres, 1, 155), 2)
    assert.equal(slotIndex(centres, 1, 29), 0)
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
