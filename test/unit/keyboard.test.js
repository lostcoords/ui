// keyboardInset(), watchKeyboard() and scrollClear() from helpers/keyboard.js, run by node's own test
// runner: node --test test/unit/
//
// They run against a stand-in visualViewport: no test browser has an on-screen keyboard, so the
// arithmetic is held here, what the sheets do with it in test/browser/sheet_keyboard.spec.js, and
// the real keyboard by hand.
import assert from "node:assert/strict"
import { afterEach, describe, test } from "node:test"

const { keyboardInset, scrollClear, watchKeyboard } = await import("../../packages/ui/js/helpers/keyboard.js")

afterEach(() => {
  for (const name of ["document", "window"]) delete globalThis[name]
})

// A phone whose fixed boxes are laid out in `fixed` pixels, whose root is `root` high, and the part
// of it to be seen.
function phone({ fixed = 800, root = fixed, viewport }) {
  const listeners = { viewport: {}, window: {} }
  const listen = (to) => ({
    addEventListener: (type, handler) => (to[type] = handler),
    removeEventListener: (type) => delete to[type],
  })
  globalThis.document = {
    documentElement: { clientHeight: root, append() {} },
    createElement: () => ({ style: {}, remove() {}, getBoundingClientRect: () => ({ height: fixed }) }),
  }
  globalThis.window = {
    innerHeight: viewport?.height ?? fixed,
    visualViewport: viewport && { scale: 1, offsetTop: 0, ...viewport, ...listen(listeners.viewport) },
    ...listen(listeners.window),
  }
  const frames = []
  globalThis.requestAnimationFrame = (frame) => frames.push(frame)
  globalThis.cancelAnimationFrame = () => frames.splice(0)
  return { listeners, frame: () => frames.splice(0).forEach((frame) => frame()) }
}

describe("the on-screen keyboard", () => {
  afterEach(() => {
    for (const name of ["requestAnimationFrame", "cancelAnimationFrame"]) delete globalThis[name]
  })

  test("with none, nothing is covered and the height is the window's", () => {
    phone({ viewport: { height: 800 } })
    assert.deepEqual(keyboardInset(), { keyboard: 0, covered: 0, height: 800 })
  })

  test("a keyboard covers its own height of a box on the bottom edge", () => {
    phone({ viewport: { height: 460 } })
    assert.deepEqual(keyboardInset(), { keyboard: 340, covered: 340, height: 460 })
  })

  test("the visible part panned down to show a field leaves less covered, and at the bottom nothing", () => {
    phone({ viewport: { height: 460, offsetTop: 200 } })
    assert.deepEqual(keyboardInset(), { keyboard: 340, covered: 140, height: 460 })
    // iOS Safari, as read in the Simulator: 678 of layout, 410 to see, panned by the other 268.
    phone({ fixed: 678, viewport: { height: 410, offsetTop: 268 } })
    assert.deepEqual(keyboardInset(), { keyboard: 268, covered: 0, height: 410 })
  })

  test("a few pixels are a toolbar settling or what iOS 26.0 leaves behind, not a keyboard", () => {
    phone({ viewport: { height: 776 } })
    assert.deepEqual(keyboardInset(), { keyboard: 0, covered: 0, height: 776 })
    phone({ viewport: { height: 740 }, root: 800, fixed: 760 })
    assert.equal(keyboardInset().keyboard, 0)
  })

  test("it is measured against the height fixed boxes have, which Android's folded toolbar adds to the root's", () => {
    phone({ root: 744, fixed: 800, viewport: { height: 460 } })
    assert.deepEqual(keyboardInset(), { keyboard: 340, covered: 340, height: 460 })
    phone({ root: 744, fixed: 800, viewport: { height: 800 } })
    assert.equal(keyboardInset().keyboard, 0)
  })

  test("a pinch zoom is no keyboard, and neither is a browser without visualViewport", () => {
    phone({ viewport: { height: 400, scale: 2 } })
    assert.equal(keyboardInset().keyboard, 0)
    phone({})
    assert.deepEqual(keyboardInset(), { keyboard: 0, covered: 0, height: 800 })
  })

  test("watchKeyboard says it once a frame when it has changed, until stopped", () => {
    const { listeners, frame } = phone({ viewport: { height: 800 } })
    const seen = []
    const stop = watchKeyboard((inset) => seen.push(inset.covered))
    window.visualViewport.height = 460
    listeners.viewport.resize()
    listeners.viewport.scroll()
    frame()
    assert.deepEqual(seen, [340])

    listeners.window.resize()
    frame()
    assert.deepEqual(seen, [340], "nothing changed")

    stop()
    assert.deepEqual(listeners, { viewport: {}, window: {} })
  })
})

describe("scrollClear", () => {
  const box = (top, bottom) => ({ getBoundingClientRect: () => ({ top, bottom }) })
  const scroller = (top, bottom) => ({ ...box(top, bottom), scrollTop: 100 })

  test("a field under the scroller's bottom bar scrolls up clear of it", () => {
    const sheet = scroller(200, 600)
    scrollClear(sheet, box(540, 580), { bottom: 60 })
    assert.equal(sheet.scrollTop, 100 + 580 - (600 - 60 - 12))
  })

  test("a field under the top bar scrolls down clear of it", () => {
    const sheet = scroller(200, 600)
    scrollClear(sheet, box(220, 260), { top: 56 })
    assert.equal(sheet.scrollTop, 100 + 220 - (200 + 56 + 12))
  })

  test("a field in clear view stays, and one taller than the room keeps its top in view", () => {
    const sheet = scroller(200, 600)
    scrollClear(sheet, box(300, 340))
    assert.equal(sheet.scrollTop, 100)
    scrollClear(sheet, box(230, 900))
    assert.equal(sheet.scrollTop, 100 + 230 - 212)
  })
})
