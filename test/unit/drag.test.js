// Where a released drag lands, from helpers/drag.js, run by node's own test runner:
// node --test test/unit/
//
// lc-sheet and lc-snap-sheet use these, and apps import them for surfaces of their own.
import assert from "node:assert/strict"
import { register } from "node:module"
import { describe, test } from "node:test"

register("./kit_imports.mjs", import.meta.url)
const { nearest, project, rubberBand } = await import("../../app/javascript/lostcoords/ui/helpers/drag.js")

const rests = [
  { snap: "peek", height: 96 },
  { snap: "half", height: 400 },
  { snap: "full", height: 780 },
]

describe("project", () => {
  test("a finger held still lands where it is", () => {
    assert.equal(project(300, 0), 300)
  })

  test("a fling up carries the surface higher, as velocity is down-positive", () => {
    assert.equal(project(300, -1), 480)
  })

  test("a fling down carries it lower", () => {
    assert.equal(project(300, 1), 120)
  })
})

describe("nearest", () => {
  test("picks the rest closest to a height", () => {
    assert.equal(nearest(rests, 230).snap, "peek")
    assert.equal(nearest(rests, 260).snap, "half")
    assert.equal(nearest(rests, 2000).snap, "full")
  })

  test("a slow lift between peek and half lands on the nearer, and a fling up past it on half", () => {
    assert.equal(nearest(rests, project(200, 0)).snap, "peek")
    assert.equal(nearest(rests, project(200, -0.5)).snap, "half")
  })
})

describe("rubberBand", () => {
  const bounds = { min: 96, max: 780, room: 120 }

  test("follows the finger between its bounds", () => {
    assert.equal(rubberBand(500, bounds), 500)
  })

  test("past either bound it resists and never goes a room further", () => {
    const above = rubberBand(780 + 60, bounds)
    assert.ok(above > 780 && above < 840)
    assert.ok(rubberBand(780 + 100000, bounds) < 780 + 120)
    const below = rubberBand(96 - 60, bounds)
    assert.ok(below < 96 && below > 36)
    assert.ok(rubberBand(96 - 100000, bounds) > 96 - 120)
  })

  test("without a bound it doesn't resist on that side", () => {
    assert.equal(rubberBand(-500, { max: 0, room: 120 }), -500)
  })
})
