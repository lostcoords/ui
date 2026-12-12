import { topModalElement } from "lostcoords/ui/helpers/dismiss_stack"
import { durationOf, retryAfterOf } from "lostcoords/ui/helpers/requests"

// Every turbo-frame with data-lc-poll="15s" (or "500ms", "2m") reloads that often, through one timer
// for the whole page: the timer waits for the frame that is due first, and no frame costs anything
// between reloads. A frame with refresh="morph" morphs its new content in, so what it holds keeps
// its focus and state.
//
// data-lc-poll can also sit on an element inside the frame, as part of what the frame's answer
// renders: the frame polls while its content holds one, and stops when an answer leaves it out (an
// import that has finished). A frame render replaces the frame's children and never its own
// attributes, so only a marker inside it can come and go with the answer.
//
// A frame due while a reload would get in the way waits, and reloads once when the reason ends,
// however many reloads it missed:
// - the tab is hidden, or the browser is offline;
// - a modal dialog is open and the frame is behind it;
// - the frame holds an open dialog or popover, or the focused form field (the person is typing).
//
// A reload that fails leaves the frame as it was and raises no request-failure toast. Each failure
// in a row doubles the longest wait before the next, up to 16 times the interval, and the wait is
// drawn at random between the interval and that (full jitter, so pages that failed together after a
// deploy don't come back together); an answer resets it, and a Retry-After on the failure
// (a 429 or a 503) is the least the wait can be. A request that outlasts 40 s (data-lc-timeout) counts as a failure. An
// answer that redirected to a page without the frame (a sign-in, or the record it showed is done)
// becomes a visit to that page, as Turbo's own frame-missing does; any other answer without the
// frame counts as a failure, unless the marker also has data-lc-poll-visit: then any answer without
// the frame becomes that visit. A reload still in flight when the marker leaves the page (the frame
// is removed, or an answer takes the marker out) is aborted.
//
// A frame's first reload is one interval after it appears. A frame still loading counts as
// reloaded. Frames are found when Turbo renders: a visit, a frame load, a morph or a stream.
// `import "lostcoords/ui"` loads this and calls startPolling; calling it again does nothing.

const MARKER = "[data-lc-poll]"
const VISIT = "data-lc-poll-visit"
// Reloading more often than this is a mistake in the interval.
const SHORTEST = 1000
// Failures in a row past this don't lengthen the wait: 2 ** 4 is 16 times the interval.
const BACKOFF = 4
const EDITING = "input, textarea, select, [contenteditable]:not([contenteditable='false'])"

// Per polled frame: its interval in milliseconds, when it is due, by performance.now(), its
// failures in a row, whether any answer without the frame is visited, whether its reload has
// settled, and what aborts the reload in flight.
const polls = new WeakMap()
// The frames the last look found, so a frame that stops polling forgets when it was due.
let polled = new Set()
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
    "lc:modal-change",
  ])
    document.addEventListener(type, soon)
  addEventListener("online", soon)
  addEventListener("offline", soon)
  // Focus leaving a field, and a dialog or popover closing that the kit doesn't track.
  document.addEventListener("focusout", soon)
  document.addEventListener("close", soon, true)
  document.addEventListener("toggle", soon, true)
  document.addEventListener("lc-request:failed", (event) => {
    const poll = polls.get(event.target)
    if (!poll || event.detail.kind === "page") return
    event.preventDefault()
    if (event.detail.kind === "timeout") settle(event.target, false)
  })
  // Each request settles once: a failed answer or no answer at all, an answer without the frame,
  // or the frame rendered. A successful answer can still lack the frame, so it settles on render.
  document.addEventListener("turbo:before-fetch-request", ({ target, detail }) => {
    const poll = polls.get(target)
    if (!poll) return
    poll.settled = false
    poll.abort = abortable(detail.fetchOptions)
  })
  document.addEventListener("turbo:before-fetch-response", ({ target, detail }) => {
    const poll = polls.get(target)
    if (!poll || detail.fetchResponse.succeeded) return
    const seconds = retryAfterOf(detail.fetchResponse.response.headers)
    if (seconds) poll.notBefore = performance.now() + seconds * 1000
    settle(target, false)
  })
  document.addEventListener("turbo:fetch-request-error", ({ target }) => {
    if (polls.has(target)) settle(target, false)
  })
  document.addEventListener("turbo:frame-load", ({ target }) => {
    if (polls.has(target)) settle(target, true)
  })
  document.addEventListener("turbo:frame-missing", missing)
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
  const frames = pollingFrames()
  for (const frame of polled) {
    if (frames.has(frame)) continue
    const poll = polls.get(frame)
    if (poll && !poll.settled) poll.abort?.()
    polls.delete(frame)
  }
  polled = new Set(frames.keys())
  if (document.hidden || !navigator.onLine) return

  const now = performance.now()
  const modal = topModalElement()
  let next = Number.POSITIVE_INFINITY
  for (const [frame, { every, visits }] of frames) {
    let poll = polls.get(frame)
    if (poll?.every !== every)
      polls.set(frame, (poll = { every, due: now + every, failures: 0, settled: true }))
    poll.visits = visits
    if (poll.due <= now) {
      // It waits for the event that ends the pause, and isn't counted here.
      if (paused(frame, modal)) continue
      if (!frame.hasAttribute("busy")) reload(frame)
      poll.due = now + wait(poll)
    }
    next = Math.min(next, poll.due)
  }
  if (Number.isFinite(next)) timer = setTimeout(tick, next - now)
}

// Each polled frame, with its interval and whether it visits any answer without the frame: its own
// data-lc-poll, or else the first marker it holds that is its own rather than a frame's inside it.
function pollingFrames() {
  const frames = new Map()
  for (const element of document.querySelectorAll(MARKER)) {
    const frame = element.localName === "turbo-frame" ? element : element.closest("turbo-frame")
    if (!frame || (frames.has(frame) && frame !== element)) continue
    const every = interval(element.dataset.lcPoll)
    if (every) frames.set(frame, { every, visits: element.hasAttribute(VISIT) })
  }
  return frames
}

function interval(value) {
  const milliseconds = durationOf(value)
  return milliseconds ? Math.max(SHORTEST, milliseconds) : 0
}

function wait({ every, failures, notBefore = 0 }) {
  const longest = every * 2 ** Math.min(failures, BACKOFF)
  const jittered = every + Math.random() * (longest - every)
  return Math.max(jittered, notBefore - performance.now())
}

// How a reload went: the next is one wait from now.
function settle(frame, succeeded) {
  const poll = polls.get(frame)
  if (poll.settled) return
  poll.settled = true
  poll.failures = succeeded ? 0 : poll.failures + 1
  poll.due = performance.now() + wait(poll)
  poll.notBefore = 0
  soon()
}

// A redirect to a page without the frame is where the server sends the reader now; the frame
// can't show it, so the page goes there, as does any answer without the frame from a marker with
// data-lc-poll-visit. Any other answer without the frame is a failure, and the frame keeps what it
// showed.
function missing(event) {
  const frame = event.target
  const poll = polls.get(frame)
  if (!poll) return
  event.preventDefault()
  const { response, visit } = event.detail
  if (poll.visits || (response.redirected && response.ok)) {
    polls.delete(frame)
    polled.delete(frame)
    visit(response)
  } else settle(frame, false)
}

// Lets the reload be aborted from here as well as by whoever started it; returns the abort.
function abortable(fetchOptions) {
  const controller = new AbortController()
  const original = fetchOptions.signal
  if (original?.aborted) controller.abort()
  else original?.addEventListener("abort", () => controller.abort(), { once: true })
  fetchOptions.signal = controller.signal
  return () => controller.abort()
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
