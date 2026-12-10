// The crop arithmetic of helpers/crop.js, run by node's own test runner: node --test test/unit/
import assert from "node:assert/strict"
import { describe, test } from "node:test"
import {
  centred,
  clamp,
  MAX_ZOOM,
  outputSize,
  pan,
  placement,
  source,
  zoomAt,
} from "../../app/javascript/lostcoords/ui/helpers/crop.js"

const landscape = { width: 4000, height: 3000 }

describe("a crop", () => {
  test("starts as the largest square in the middle of the photo", () => {
    assert.deepEqual(centred(landscape), { x: 2000, y: 1500, zoom: 1 })
    assert.deepEqual(source(landscape, centred(landscape)), { sx: 500, sy: 0, side: 3000 })
  })

  test("stays inside the photo and between zoom 1 and the most it zooms", () => {
    assert.deepEqual(clamp(landscape, { x: 0, y: 9999, zoom: 1 }), { x: 1500, y: 1500, zoom: 1 })
    assert.equal(clamp(landscape, { x: 2000, y: 1500, zoom: 9 }).zoom, MAX_ZOOM)
    assert.equal(clamp(landscape, { x: 2000, y: 1500, zoom: 0.2 }).zoom, 1)
  })
})

describe("pan", () => {
  test("the photo follows the pointer, so the crop moves the other way, in the photo's pixels", () => {
    // A 300px stage shows 3000 photo pixels: one screen pixel is ten.
    const moved = pan(landscape, centred(landscape), 10, 0, 300)
    assert.deepEqual(moved, { x: 1900, y: 1500, zoom: 1 })
  })

  test("it stops at the photo's edge", () => {
    assert.equal(pan(landscape, centred(landscape), -1000, 0, 300).x, 2500)
    assert.equal(pan(landscape, centred(landscape), 0, 50, 300).y, 1500)
  })
})

describe("zoomAt", () => {
  test("zooming at the middle keeps the middle", () => {
    assert.deepEqual(zoomAt(landscape, centred(landscape), 2), { x: 2000, y: 1500, zoom: 2 })
  })

  test("zooming at a point keeps the photo's pixel under it still", () => {
    const crop = zoomAt(landscape, centred(landscape), 2, { x: 0.25, y: 0.5 })
    // The point a quarter across the stage was photo pixel 500 + 750 = 1250, and still is.
    const { sx, side } = source(landscape, crop)
    assert.equal(sx + 0.25 * side, 1250)
  })
})

describe("placement", () => {
  test("sizes the photo on the stage at zoom 1 and moves its crop to the stage's corner", () => {
    assert.deepEqual(placement(landscape, centred(landscape)), {
      width: "133.3333%",
      height: "100%",
      transform: "scale(1) translate(-12.5%, 0%)",
    })
  })
})

describe("outputSize", () => {
  test("is the crop's own pixels, capped, and never scales a small photo up", () => {
    assert.equal(outputSize(3000, 512), 512)
    assert.equal(outputSize(200.4, 512), 200)
  })
})
