import { prefersReducedMotion } from "lostcoords/ui/helpers/viewport"

// One vertical drag, for a surface that follows the finger and lands on a rest: lc-sheet (detents
// and dismissal) and lc-snap-sheet (named rests). This module tracks the gesture and holds the
// arithmetic; the controller decides what moves.

const PROJECTION_MS = 180
// A finger held still this long before lifting has no fling left in it.
const STILL_MS = 80
// The release speed is the finger's over the last of its path, not over the whole drag.
const VELOCITY_WINDOW_MS = 100
// How far a finger travels before a press is a drag and not a tap: under the 10px every library
// and platform stays within, and the sheet then catches up to the finger, so it never lags it.
const SLOP = 6
// --lc-ease-sheet, cubic-bezier(0.32, 0.72, 0, 1), starts at 0.72 / 0.32 = 2.25× its average
// speed. Change both together.
const EASE_START = 0.72 / 0.32
const FASTEST_MS = 240

// Follows vertical drags on element and returns a function that stops.
//   enabled(event)             whether a drag may start from this touch or press
//   owns(event)                whether a touch here is the surface's from the start, with no scroller
//                              to hand it to: the element's touch-action is none there, so pointer
//                              events follow the finger from its first pixel. Chromium holds back a
//                              touch's first ~15px of touchmoves, and that delay is the sheet lagging.
//   claims({ dx, dy, target }) on a touch's first move, where owns() is false: is the drag the
//                              surface's, not a scroller's?
//   grip(event)                whether a mouse press is on the part a mouse drags by
//   start()                    the drag has begun
//   move(dy)                   how far the finger is from where it went down, down being positive;
//                              called at most once a frame
//   end(velocity)              the finger lifted, at this many pixels a millisecond (0 if held still)
//   tap(event)                 a touch ended without becoming a drag
// Where a scroller may take the touch, the first touchmove decides whether the gesture is the
// surface's or the scroller's: a touchmove that isn't cancelled at once lets native scrolling
// start, and that can't be taken back.
export function trackDrag(
  element,
  {
    enabled = () => true,
    owns = () => false,
    claims = () => true,
    grip = () => true,
    start,
    move,
    end,
    tap,
  },
) {
  let gesture = null
  // A touch that pointer events follow: its touch events only say where it ended.
  let pointerTouch = false
  let pointerDragged = false
  let frame = 0

  const begin = (x, y, time, target) => {
    gesture = { startX: x, startY: y, lastY: y, samples: [{ y, time }], target, dragging: false }
  }
  const drag = () => {
    gesture.dragging = true
    start()
    schedule()
  }
  const sample = (y, time) => {
    const { samples } = gesture
    samples.push({ y, time })
    while (samples.length > 2 && time - samples[0].time > VELOCITY_WINDOW_MS) samples.shift()
    gesture.lastY = y
  }
  const track = (y, time) => {
    sample(y, time)
    schedule()
  }
  // The move is written once a frame, from the latest sample, and reads nothing.
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(flush)
  }
  const flush = () => {
    frame = 0
    if (gesture?.dragging) move(gesture.lastY - gesture.startY)
  }
  const release = (time) => {
    cancelAnimationFrame(frame)
    flush()
    const { samples } = gesture
    const [first, last] = [samples[0], samples.at(-1)]
    const span = last.time - first.time
    const still = time - last.time > STILL_MS || span <= 0
    end(still ? 0 : (last.y - first.y) / span)
  }

  const touchStart = (event) => {
    if (event.touches.length > 1) cancelPointer()
    if (pointerTouch) return
    gesture = null
    if (event.touches.length !== 1 || !enabled(event)) return
    const touch = event.touches[0]
    begin(touch.clientX, touch.clientY, event.timeStamp, event.target)
  }
  const touchMove = (event) => {
    if (!gesture || pointerTouch) return
    const touch = event.touches[0]
    if (!gesture.dragging) {
      const [dx, dy] = [touch.clientX - gesture.startX, touch.clientY - gesture.startY]
      if (dx === 0 && dy === 0) return
      if (Math.abs(dx) > Math.abs(dy) || !claims({ dx, dy, target: gesture.target })) {
        gesture = null
        return
      }
      drag()
    }
    event.preventDefault()
    track(touch.clientY, event.timeStamp)
  }
  const touchEnd = (event) => {
    if (pointerTouch) {
      pointerTouch = false
      if (!pointerDragged && event.type === "touchend") tap?.(event)
      return
    }
    if (gesture?.dragging) release(event.timeStamp)
    else if (gesture && event.type === "touchend") tap?.(event)
    cancelAnimationFrame(frame)
    frame = 0
    gesture = null
  }

  // A mouse drags from the grip at once, and a touch the surface owns once it has travelled SLOP:
  // there is no scroller to hand either gesture to.
  const pointerMove = (event) => {
    if (!gesture || event.pointerId !== gesture.pointerId) return
    if (!gesture.dragging) {
      const [dx, dy] = [event.clientX - gesture.startX, event.clientY - gesture.startY]
      if (Math.abs(dx) >= SLOP && Math.abs(dx) > Math.abs(dy)) return cancelPointer()
      if (Math.abs(dy) < SLOP) return
      pointerDragged = true
      drag()
    }
    track(event.clientY, event.timeStamp)
  }
  const pointerUp = (event) => {
    if (!gesture || event.pointerId !== gesture.pointerId) return
    stopPointer()
    // A drag ends in a click wherever the pointer is, which is not a click on what is under it.
    if (gesture.dragging && Math.abs(event.clientY - gesture.startY) > 4)
      swallowNextClick(gesture.touch ? TOUCH_CLICK_MS : 0)
    if (gesture.dragging) release(event.timeStamp)
    gesture = null
  }
  const stopPointer = () => {
    window.removeEventListener("pointermove", pointerMove)
    window.removeEventListener("pointerup", pointerUp)
    window.removeEventListener("pointercancel", pointerUp)
  }
  const cancelPointer = () => {
    stopPointer()
    cancelAnimationFrame(frame)
    frame = 0
    gesture = null
    pointerTouch = false
  }
  const pointerDown = (event) => {
    const mouse = event.pointerType === "mouse"
    if (!event.isPrimary || !enabled(event)) return
    if (mouse ? event.button !== 0 || !grip(event) : !owns(event)) return
    begin(event.clientX, event.clientY, event.timeStamp, event.target)
    gesture.pointerId = event.pointerId
    gesture.touch = !mouse
    if (mouse) drag()
    else [pointerTouch, pointerDragged] = [event.pointerType === "touch", false]
    window.addEventListener("pointermove", pointerMove)
    window.addEventListener("pointerup", pointerUp)
    window.addEventListener("pointercancel", pointerUp)
  }

  element.addEventListener("touchstart", touchStart, { passive: true })
  element.addEventListener("touchmove", touchMove, { passive: false })
  element.addEventListener("touchend", touchEnd)
  element.addEventListener("touchcancel", touchEnd)
  element.addEventListener("pointerdown", pointerDown)
  return () => {
    element.removeEventListener("touchstart", touchStart)
    element.removeEventListener("touchmove", touchMove)
    element.removeEventListener("touchend", touchEnd)
    element.removeEventListener("touchcancel", touchEnd)
    element.removeEventListener("pointerdown", pointerDown)
    cancelPointer()
  }
}

// The click that follows a drag's release is not a click on what is under the pointer. A mouse's
// follows at once; a touch's comes a moment after the finger lifts, so it is waited for.
const TOUCH_CLICK_MS = 100

export function swallowNextClick(wait = 0) {
  const swallow = (event) => {
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  window.addEventListener("click", swallow, { capture: true, once: true })
  setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), wait)
}

// Where a surface showing `visible` pixels would come to rest if let go at `velocity`.
export function project(visible, velocity) {
  return visible - velocity * PROJECTION_MS
}

// The finger's travel that put a surface at `shown`: rubberBand's inverse, so a drag that picks up
// a surface already stretched past its limit carries on from where it is and doesn't jump.
export function unrubberBand(shown, { min = -Infinity, max = Infinity, room }) {
  const unresist = (over) => room * (1 / (1 - Math.min(over / room, 0.999)) - 1)
  if (shown > max) return max + unresist(shown - max)
  if (shown < min) return min - unresist(min - shown)
  return shown
}

// A release this fast, in pixels a millisecond, is a flick: it moves a surface at least one rest.
const FLICK = 0.4

// Where a surface released at `shown` pixels, at `velocity`, rests: the rest nearest to where its
// speed projects it, and a flick that projects back onto `from`, the rest the drag began at, goes
// to the next rest the way it was flung (up is negative). `rests` are lowest first.
export function landing(rests, from, shown, velocity) {
  const target = nearest(rests, project(shown, velocity))
  if (target.height !== from?.height || Math.abs(velocity) < FLICK) return target
  return rests[rests.indexOf(target) + (velocity < 0 ? 1 : -1)] ?? target
}

// The rest (an object with a height) nearest to a height.
export function nearest(rests, height) {
  return rests.reduce((best, rest) =>
    Math.abs(rest.height - height) < Math.abs(best.height - height) ? rest : best,
  )
}

// Past max, and below min, the surface follows the finger against growing resistance and never
// goes further than room: the UIKit rubber band.
export function rubberBand(wanted, { min = -Infinity, max = Infinity, room }) {
  const resist = (over) => room * (1 - 1 / (over / room + 1))
  if (wanted > max) return max + resist(wanted - max)
  if (wanted < min) return min - resist(min - wanted)
  return wanted
}

// The sheet beat, --lc-duration-sheet, in milliseconds. A released sheet sets its own; pass it to
// read that beat.
export function sheetDuration(element = document.documentElement) {
  if (prefersReducedMotion()) return 0
  const value = getComputedStyle(element).getPropertyValue("--lc-duration-sheet").trim()
  return value.endsWith("ms") ? Number.parseFloat(value) : Number.parseFloat(value) * 1000
}

// UIKit hands a released sheet on at the finger's speed. The sheet curve opens at EASE_START times
// its average speed, so a beat of EASE_START × distance ÷ speed carries a fling on without a jolt;
// a slow lift keeps the full beat. Sets --lc-duration-sheet on element, or clears it.
export function pace(element, distance, velocity) {
  const full = sheetDuration()
  const speed = Math.abs(velocity)
  if (!full || !speed) return element.style.removeProperty("--lc-duration-sheet")

  const beat = Math.min(full, Math.max(FASTEST_MS, (EASE_START * Math.abs(distance)) / speed))
  element.style.setProperty("--lc-duration-sheet", `${Math.round(beat)}ms`)
}
