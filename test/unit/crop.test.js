// The crop arithmetic of helpers/crop.js, run by node's own test runner: node --test test/unit/
import assert from "node:assert/strict"
import { describe, test } from "node:test"
import {
  centred,
  clamp,
  MAX_ZOOM,
  matrix,
  outputSize,
  pan,
  placement,
  rotate,
  side,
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
      transform: "translate(37.5%, 50%) scale(1) translate(-50%, -50%)",
    })
  })

  test("turns the photo about the stage's middle", () => {
    const { transform } = placement(landscape, rotate(landscape, centred(landscape), 90))
    assert.equal(transform, "translate(37.5%, 50%) rotate(90deg) scale(1) translate(-50%, -50%)")
  })
})

// Where the stage point (u, v), as fractions of its side, falls in the photo: the canvas transform
// run backwards, so every test checks the same picture the upload gets.
const under = (photo, crop, u, v) => {
  const [a, b, c, d, e, f] = matrix(photo, crop, 1)
  const det = a * d - b * c
  return { x: (d * (u - e) - c * (v - f)) / det, y: (a * (v - f) - b * (u - e)) / det }
}
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} is not ${expected}`)

describe("rotation", () => {
  test("a quarter turn keeps the square's side, and shows the photo turned clockwise", () => {
    const turned = rotate(landscape, centred(landscape), 90)
    near(side(landscape, 1, 90), 3000)
    // The stage's top-left corner shows the photo's bottom-left corner of the square.
    const corner = under(landscape, turned, 0, 0)
    near(corner.x, 500)
    near(corner.y, 3000)
  })

  test("straightening shrinks the square so its corners stay inside the photo", () => {
    const crooked = rotate(landscape, centred(landscape), 20)
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const { x, y } = under(landscape, crooked, u, v)
      assert.ok(x >= -1e-6 && x <= 4000 + 1e-6 && y >= -1e-6 && y <= 3000 + 1e-6, `${x}, ${y}`)
    }
    assert.ok(side(landscape, 1, 20) < 3000)
  })

  test("a turned photo still follows the pointer", () => {
    // Turned 90°, a drag to the right on the stage moves the photo's top towards the pointer.
    const turned = rotate(landscape, zoomAt(landscape, centred(landscape), 2), 90)
    const moved = pan(landscape, turned, 10, 0, 300)
    near(moved.x, turned.x)
    near(moved.y, turned.y + 50)
  })

  test("zooming a turned photo keeps the photo's pixel under the pointer still", () => {
    const turned = rotate(landscape, centred(landscape), 30)
    const before = under(landscape, turned, 0.25, 0.75)
    const after = under(landscape, zoomAt(landscape, turned, 2, { x: 0.25, y: 0.75 }), 0.25, 0.75)
    near(after.x, before.x)
    near(after.y, before.y)
  })

  test("without a rotation the canvas transform draws the upright square", () => {
    const crop = zoomAt(landscape, centred(landscape), 2, { x: 0.25, y: 0.5 })
    const { sx, sy, side: length } = source(landscape, crop)
    const [a, b, c, d, e, f] = matrix(landscape, crop, 512)
    near(b, 0)
    near(c, 0)
    near(a, 512 / length)
    near(d, 512 / length)
    near(e, -sx * a)
    near(f, -sy * d)
  })
})

describe("outputSize", () => {
  test("is the crop's own pixels, capped, and never scales a small photo up", () => {
    assert.equal(outputSize(3000, 512), 512)
    assert.equal(outputSize(200.4, 512), 200)
  })
})
