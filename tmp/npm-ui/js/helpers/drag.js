import { prefersReducedMotion } from "./viewport.js"


const PROJECTION_MS = 180
const STILL_MS = 80
const VELOCITY_WINDOW_MS = 100
const SLOP = 6
const EASE_START = 0.72 / 0.32
const FASTEST_MS = 240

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

const TOUCH_CLICK_MS = 100

export function swallowNextClick(wait = 0) {
  const swallow = (event) => {
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  window.addEventListener("click", swallow, { capture: true, once: true })
  setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), wait)
}

export function project(visible, velocity) {
  return visible - velocity * PROJECTION_MS
}

export function unrubberBand(shown, { min = -Infinity, max = Infinity, room }) {
  const unresist = (over) => room * (1 / (1 - Math.min(over / room, 0.999)) - 1)
  if (shown > max) return max + unresist(shown - max)
  if (shown < min) return min - unresist(min - shown)
  return shown
}

const FLICK = 0.4

export function landing(rests, from, shown, velocity) {
  const target = nearest(rests, project(shown, velocity))
  if (target.height !== from?.height || Math.abs(velocity) < FLICK) return target
  return rests[rests.indexOf(target) + (velocity < 0 ? 1 : -1)] ?? target
}

export function nearest(rests, height) {
  return rests.reduce((best, rest) =>
    Math.abs(rest.height - height) < Math.abs(best.height - height) ? rest : best,
  )
}

export function rubberBand(wanted, { min = -Infinity, max = Infinity, room }) {
  const resist = (over) => room * (1 - 1 / (over / room + 1))
  if (wanted > max) return max + resist(wanted - max)
  if (wanted < min) return min - resist(min - wanted)
  return wanted
}

export function sheetDuration(element = document.documentElement) {
  if (prefersReducedMotion()) return 0
  const value = getComputedStyle(element).getPropertyValue("--lc-duration-sheet").trim()
  return value.endsWith("ms") ? Number.parseFloat(value) : Number.parseFloat(value) * 1000
}

export function pace(element, distance, velocity) {
  const full = sheetDuration()
  const speed = Math.abs(velocity)
  if (!full || !speed) return element.style.removeProperty("--lc-duration-sheet")

  const beat = Math.min(full, Math.max(FASTEST_MS, (EASE_START * Math.abs(distance)) / speed))
  element.style.setProperty("--lc-duration-sheet", `${Math.round(beat)}ms`)
}
