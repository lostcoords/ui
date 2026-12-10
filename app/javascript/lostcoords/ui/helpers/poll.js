import { topModalElement } from "lostcoords/ui/helpers/dismiss_stack"

// Every turbo-frame with data-lc-poll="15s" (or "500ms", "2m") reloads that often, through one timer
// for the whole page: the timer waits for the frame that is due first, and no frame costs anything
// between reloads. A frame with refresh="morph" morphs its new content in, so what it holds keeps
// its focus and state.
//
// A frame due while a reload would get in the way waits, and reloads once when the reason ends,
// however many reloads it missed:
// - the tab is hidden, or the browser is offline;
// - a modal dialog is open and the frame is behind it;
// - the frame holds an open dialog or popover, or the focused form field (the person is typing).
//
// A reload that fails leaves the frame as it was and raises no request-failure toast: the next one
// tries again.
//
// A frame's first reload is one interval after it appears. A frame still loading counts as
// reloaded. Frames are found when Turbo renders: a visit, a frame load, a morph or a stream.
// `import "lostcoords/ui"` loads this and calls startPolling; calling it again does nothing.

const POLLED = "turbo-frame[data-lc-poll]"
// Reloading more often than this is a mistake in the interval.
const SHORTEST = 1000
const UNITS = { ms: 1, s: 1000, m: 60_000 }
const EDITING = "input, textarea, select, [contenteditable]:not([contenteditable='false'])"

// Per polled frame: its interval in milliseconds and when it is due, by performance.now().
const polls = new WeakMap()
let timer = null
let started = false

export function startPolling() {
  if (started) return
  started = true

  for (const type of [
    "turbo:load",
    "turbo:frame-load",
    "turbo:morph",
    "visibilitychange",
    "lc:modalchange",
  ])
    document.addEventListener(type, soon)
  addEventListener("online", soon)
  addEventListener("offline", soon)
  // Focus leaving a field, and a dialog or popover closing that the kit doesn't track.
  document.addEventListener("focusout", soon)
  document.addEventListener("close", soon, true)
  document.addEventListener("toggle", soon, true)
  document.addEventListener("lc-request:failed", (event) => {
    if (event.target.matches?.(POLLED)) event.preventDefault()
  })
  document.addEventListener("turbo:before-stream-render", (event) => {
    const render = event.detail.render
    event.detail.render = async (stream) => {
      await render(stream)
      soon()
    }
  })
  soon()
}

// After the event's own work, once focus has landed.
function soon() {
  clearTimeout(timer)
  timer = setTimeout(tick, 0)
}

// Reloads every frame that is due and free to reload, then waits for the next one due.
function tick() {
  clearTimeout(timer)
  timer = null
  if (document.hidden || !navigator.onLine) return

  const now = performance.now()
  const modal = topModalElement()
  let next = Number.POSITIVE_INFINITY
  for (const frame of document.querySelectorAll(POLLED)) {
    const every = interval(frame.dataset.lcPoll)
    if (!every) continue
    let poll = polls.get(frame)
    if (poll?.every !== every) polls.set(frame, (poll = { every, due: now + every }))
    if (poll.due <= now) {
      // It waits for the event that ends the pause, and isn't counted here.
      if (paused(frame, modal)) continue
      if (!frame.hasAttribute("busy")) reload(frame)
      poll.due = now + every
    }
    next = Math.min(next, poll.due)
  }
  if (Number.isFinite(next)) timer = setTimeout(tick, next - now)
}

function interval(value) {
  const match = value?.trim().match(/^(\d+(?:\.\d+)?)(ms|s|m)$/)
  return match ? Math.max(SHORTEST, Number(match[1]) * UNITS[match[2]]) : 0
}

function paused(frame, modal) {
  if (modal && !modal.contains(frame)) return true
  if (frame.querySelector("dialog[open], :popover-open")) return true
  const focused = document.activeElement
  return frame.contains(focused) && focused.matches(EDITING)
}

// A frame without src loads the page it is on, and takes its own frame from it.
function reload(frame) {
  if (frame.src) frame.reload()
  else frame.src = location.href
}
