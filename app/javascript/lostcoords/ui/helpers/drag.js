import { prefersReducedMotion } from "lostcoords/ui/helpers/viewport"

// One vertical drag, for a surface that follows the finger and lands on a rest: lc-sheet (detents
// and dismissal) and lc-snap-sheet (named rests). This module tracks the gesture and holds the
// arithmetic; the controller decides what moves.

const PROJECTION_MS = 180
// A finger held still this long before lifting has no fling left in it.
const STILL_MS = 80
// --lc-ease-sheet, cubic-bezier(0.32, 0.72, 0, 1), starts at 0.72 / 0.32 = 2.25× its average
// speed. Change both together.
const EASE_START = 0.72 / 0.32
const FASTEST_MS = 240

// Follows vertical drags on element and returns a function that stops.
//   enabled(event)             whether a drag may start from this touch or press
//   claims({ dx, dy, target }) on a touch's first move: is the drag the surface's, not a scroller's?
//   grip(event)                whether a mouse press is on the part a mouse drags by
//   start()                    the drag has begun
//   move(dy)                   how far the finger is from where the drag began, down being positive
//   end(velocity)              the finger lifted, at this many pixels a millisecond (0 if held still)
//   tap(event)                 a touch ended without becoming a drag
// A touch decides on its first move whether the gesture is the surface's or the scroller's: a
// touchmove that isn't cancelled at once lets native scrolling start, and that can't be taken back.
export function trackDrag(
  element,
  { enabled = () => true, claims = () => true, grip = () => true, start, move, end, tap },
) {
  let gesture = null

  const begin = (x, y, time, target) => {
    gesture = { startX: x, startY: y, lastY: y, lastT: time, velocity: 0, target, dragging: false }
  }
  const drag = (y) => {
    gesture.dragging = true
    gesture.anchorY = y
    start()
  }
  const track = (y, time) => {
    const elapsed = time - gesture.lastT
    if (elapsed > 0) gesture.velocity = (y - gesture.lastY) / elapsed
    gesture.lastY = y
    gesture.lastT = time
    move(y - gesture.anchorY)
  }
  const release = (time) => end(time - gesture.lastT > STILL_MS ? 0 : gesture.velocity)

  const touchStart = (event) => {
    gesture = null
    if (event.touches.length !== 1 || !enabled(event)) return
    const touch = event.touches[0]
    begin(touch.clientX, touch.clientY, event.timeStamp, event.target)
  }
  const touchMove = (event) => {
    if (!gesture) return
    const touch = event.touches[0]
    if (!gesture.dragging) {
      const [dx, dy] = [touch.clientX - gesture.startX, touch.clientY - gesture.startY]
      if (dx === 0 && dy === 0) return
      if (Math.abs(dx) > Math.abs(dy) || !claims({ dx, dy, target: gesture.target })) {
        gesture = null
        return
      }
      drag(touch.clientY)
    }
    event.preventDefault()
    track(touch.clientY, event.timeStamp)
  }
  const touchEnd = (event) => {
    if (gesture?.dragging) release(event.timeStamp)
    else if (gesture && event.type === "touchend") tap?.(event)
    gesture = null
  }

  // A mouse drags from the grip at once: there is no scroller to hand the gesture to.
  const pointerMove = (event) => {
    if (gesture?.dragging) track(event.clientY, event.timeStamp)
  }
  const pointerUp = (event) => {
    stopMouse()
    if (!gesture) return
    // A drag ends in a click wherever the pointer is, which is not a click on what is under it.
    if (Math.abs(event.clientY - gesture.startY) > 4) swallowNextClick()
    release(event.timeStamp)
    gesture = null
  }
  const stopMouse = () => {
    window.removeEventListener("pointermove", pointerMove)
    window.removeEventListener("pointerup", pointerUp)
    window.removeEventListener("pointercancel", pointerUp)
  }
  const pointerDown = (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0 || !enabled(event) || !grip(event))
      return
    begin(event.clientX, event.clientY, event.timeStamp, event.target)
    drag(event.clientY)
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
    stopMouse()
    gesture = null
  }
}

export function swallowNextClick() {
  const swallow = (event) => {
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  window.addEventListener("click", swallow, { capture: true, once: true })
  setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0)
}

// Where a surface showing `visible` pixels would come to rest if let go at `velocity`.
export function project(visible, velocity) {
  return visible - velocity * PROJECTION_MS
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
