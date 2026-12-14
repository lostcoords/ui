// keyboardInset() and watchKeyboard() from helpers/keyboard.js, and scrollClear() and visibleMiddle()
// from helpers/field_reveal.js, run by node's own test
// runner: node --test test/unit/
//
// They run against a stand-in visualViewport: no test browser has an on-screen keyboard, so the
// arithmetic is held here, what the sheets do with it in test/browser/sheet_keyboard.spec.js, and
// the real keyboard by hand.
import assert from "node:assert/strict"
import { register } from "node:module"
import { afterEach, describe, test } from "node:test"

register("./kit_imports.mjs", import.meta.url)
const { keyboardInset, watchKeyboard } = await import("../../packages/ui/js/helpers/keyboard.js")
const { scrollClear, visibleMiddle } = await import("../../packages/ui/js/helpers/field_reveal.js")

afterEach(() => {
  for (const name of ["document", "window"]) delete globalThis[name]
})

// A phone whose fixed boxes are laid out in `fixed` pixels, whose root is `root` high, and the part
// of it to be seen.
function phone({ fixed = 800, root = fixed, viewport, fixedTop = 0, width = 0, focused = null }) {
  const listeners = { viewport: {}, window: {} }
  const listen = (to) => ({
    addEventListener: (type, handler) => (to[type] = handler),
    removeEventListener: (type) => delete to[type],
  })
  globalThis.document = {
    documentElement: { clientHeight: root, append() {} },
    activeElement: focused,
    createElement: () => ({ style: {}, remove() {}, getBoundingClientRect: () => ({ height: fixed, top: fixedTop }) }),
  }
  globalThis.window = {
    innerHeight: viewport?.height ?? fixed,
    innerWidth: width,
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

  // An input method's candidate bar above the keys: the keyboard grows while it is up, and shrinks
  // back when the conversion is confirmed.
  // Brave on iOS: the page is made shorter for the keyboard, and its own bar covers a little more or
  // less of it from one moment to the next.
  test("a page the browser made shorter under a focused field has a keyboard still, whatever is left covered", () => {
    const field = { tagName: "TEXTAREA" }
    phone({ width: 440, fixed: 850, viewport: { height: 850 } })
    assert.equal(keyboardInset().keyboard, 0)
    phone({ width: 440, fixed: 520, viewport: { height: 520 }, focused: field })
    assert.deepEqual(keyboardInset(), { keyboard: 330, covered: 0, height: 520 })
    phone({ width: 440, fixed: 520, viewport: { height: 476 }, focused: field })
    assert.deepEqual(keyboardInset(), { keyboard: 374, covered: 44, height: 476 })
    phone({ width: 440, fixed: 520, viewport: { height: 482 }, focused: field })
    assert.deepEqual(keyboardInset(), { keyboard: 368, covered: 38, height: 482 })
  })

  test("a page made shorter with no field in focus, or by a toolbar's height, has none", () => {
    phone({ width: 441, fixed: 850, viewport: { height: 850 } })
    keyboardInset()
    phone({ width: 441, fixed: 520, viewport: { height: 520 } })
    assert.equal(keyboardInset().keyboard, 0)
    phone({ width: 441, fixed: 770, viewport: { height: 770 }, focused: { tagName: "INPUT" } })
    assert.equal(keyboardInset().keyboard, 0)
    // A turn of the phone starts again.
    phone({ width: 900, fixed: 400, viewport: { height: 400 }, focused: { tagName: "INPUT" } })
    assert.equal(keyboardInset().keyboard, 0)
  })

  test("a keyboard that grows by a candidate bar covers that much more, and is that much less to see", () => {
    phone({ viewport: { height: 460 } })
    assert.deepEqual(keyboardInset(), { keyboard: 340, covered: 340, height: 460 })
    phone({ viewport: { height: 416 } })
    assert.deepEqual(keyboardInset(), { keyboard: 384, covered: 384, height: 416 })
    // iOS, panned to the bottom for the keyboard alone: the bar is all that covers the sheet.
    phone({ fixed: 678, viewport: { height: 366, offsetTop: 268 } })
    assert.deepEqual(keyboardInset(), { keyboard: 312, covered: 44, height: 366 })
  })

  test("watchKeyboard says each step of a keyboard growing and shrinking, and a pan on its own", () => {
    const { listeners, frame } = phone({ viewport: { height: 460 } })
    const seen = []
    const stop = watchKeyboard(({ covered, height }) => seen.push([covered, height]))
    const becomes = (viewport, event = "resize") => {
      Object.assign(window.visualViewport, viewport)
      listeners.viewport[event]()
      frame()
    }
    becomes({ height: 416 })
    becomes({ height: 460 })
    becomes({ offsetTop: 120 }, "scroll")
    assert.deepEqual(seen, [
      [384, 416],
      [340, 460],
      [220, 460],
    ])
    stop()
  })

  test("the middle of what is left to see is measured as the browser measures boxes", () => {
    phone({ viewport: { height: 410 } })
    assert.equal(visibleMiddle(), 205)
    // Panned, where boxes are measured from the layout's top (Android): the pan further down.
    phone({ viewport: { height: 410, offsetTop: 47 } })
    assert.equal(visibleMiddle(), 252)
    // iOS measures from the visible part's top: a fixed box's own top is the pan above it.
    phone({ fixed: 678, fixedTop: -47, viewport: { height: 410, offsetTop: 47 } })
    assert.equal(visibleMiddle(), 205)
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

  // A field with a label above it, in a group that ends under it.
  const labelled = (top, bottom, { label = 28, hint = 0 } = {}) => ({
    ...box(top, bottom),
    labels: [box(top - label, top - 8)],
    closest: () => box(top - label, bottom + hint),
  })

  // Vary the visible room, pan, field size and label independently of any phone recording.
  // A browser may report every resize or skip straight to the final one.
  test("a rising keyboard reveals a field once and leaves it there on dismissal", () => {
    function run({ origin, height, fieldHeight, label }, covers) {
      const sheet = scroller(origin, origin + height)
      const field = () => {
        const end = origin + height - 30 - (sheet.scrollTop - 100)
        return labelled(end - fieldHeight, end, { label })
      }
      for (const bottom of covers) {
        const before = sheet.scrollTop
        scrollClear(sheet, field(), { bottom })
        const { top, bottom: end } = field().getBoundingClientRect()
        assert.ok(top - label >= origin)
        assert.ok(end <= origin + height - bottom)
        assert.ok(sheet.scrollTop >= before)
        const settled = sheet.scrollTop
        scrollClear(sheet, field(), { bottom })
        assert.equal(sheet.scrollTop, settled, "a repeated resize must not move it again")
      }
      return sheet.scrollTop
    }

    for (const height of [512, 720, 935]) {
      const peak = Math.floor(height * 0.58)
      const steps = [0, 43, 117, peak - 36, peak, peak - 36, 0]
      for (const origin of [-183.5, 0, 79]) {
        for (const fieldHeight of [36, 52, 72]) {
          for (const label of [18, 56]) {
            const layout = { origin, height, fieldHeight, label }
            assert.equal(run(layout, steps), run(layout, [peak]), JSON.stringify(layout))
          }
        }
      }
    }
  })

  test("a field under the top bar comes clear with its label", () => {
    const sheet = scroller(200, 600)
    scrollClear(sheet, labelled(270, 310), { top: 56 })
    assert.equal(sheet.scrollTop, 100 + (270 - 28) - (200 + 56 + 12))
  })

  test("a field under the bottom bar comes clear with the hint under it", () => {
    const sheet = scroller(200, 600)
    scrollClear(sheet, labelled(500, 540, { hint: 24 }), { bottom: 60 })
    assert.equal(sheet.scrollTop, 100 + (540 + 24) - (600 - 60 - 12))
  })

  test("a group taller than the room gives way to its field", () => {
    const sheet = scroller(200, 600)
    scrollClear(sheet, labelled(520, 560, { label: 400 }), { bottom: 60 })
    assert.equal(sheet.scrollTop, 100 + 560 - (600 - 60 - 12))
  })

  test("with a middle, the field's own middle goes there", () => {
    const sheet = scroller(200, 600)
    scrollClear(sheet, labelled(500, 540), { top: 56, bottom: 60, middle: 400 })
    assert.equal(sheet.scrollTop, 100 + 520 - 400)
    scrollClear(sheet, labelled(280, 320), { top: 56, bottom: 60, middle: 400 })
    assert.equal(sheet.scrollTop, 220 + 300 - 400)
  })

  test("a middle the group can't reach in the clear stops where its label, or its end, would go under a bar", () => {
    const sheet = scroller(200, 600)
    // The room is 268 to 528. A middle of 500 would put the field's end at 520 and its hint under the bar.
    scrollClear(sheet, labelled(300, 340, { hint: 24 }), { top: 56, bottom: 60, middle: 500 })
    assert.equal(sheet.scrollTop, 100 + (340 + 24) - 528)
    sheet.scrollTop = 100
    scrollClear(sheet, labelled(400, 440), { top: 56, bottom: 60, middle: 280 })
    assert.equal(sheet.scrollTop, 100 + (400 - 28) - 268)
  })

  test("a field in clear view stays", () => {
    const sheet = scroller(200, 600)
    scrollClear(sheet, box(300, 340))
    assert.equal(sheet.scrollTop, 100)
  })

  // The room is 212 to 588, and a line is 48 tall.
  test("a field taller than the room keeps the line that was pressed, by the least scrolling", () => {
    const sheet = scroller(200, 600)
    scrollClear(sheet, labelled(230, 900), { line: 200 })
    assert.equal(sheet.scrollTop, 100, "the line at 430 is in the clear: nothing moves")
    scrollClear(sheet, labelled(230, 900), { line: 400 })
    assert.equal(sheet.scrollTop, 100 + (630 + 24) - 588, "the line at 630 comes just clear of the end")
    sheet.scrollTop = 100
    scrollClear(sheet, labelled(-300, 500), { line: 400 })
    assert.equal(sheet.scrollTop, 100 + (100 - 24) - 212, "and one above, just clear of the start")
    sheet.scrollTop = 100
    scrollClear(sheet, labelled(230, 900), { line: 665 })
    assert.equal(sheet.scrollTop, 100 + 900 - 588, "the last line is the field's own end")
  })

  test("with no press, a field taller than the room keeps its first line, and its label where that is what comes in", () => {
    const sheet = scroller(200, 600)
    scrollClear(sheet, labelled(230, 900))
    assert.equal(sheet.scrollTop, 100, "its first line is in the clear: the label, 10 under the edge, stays there")
    sheet.scrollTop = 100
    scrollClear(sheet, labelled(560, 1200))
    assert.equal(sheet.scrollTop, 100 + (560 + 48) - 588, "from under the end, a line of it")
    sheet.scrollTop = 100
    scrollClear(sheet, labelled(-400, 220))
    assert.equal(sheet.scrollTop, 100 + (-400 - 28) - 212, "from over the start, the label and the first line")
    sheet.scrollTop = 100
    scrollClear(sheet, labelled(300, 900), { middle: 400 })
    assert.equal(sheet.scrollTop, 100, "and it has no middle to go to")
  })
})
