import { topModalElement } from "./dismiss_stack.js"
import { durationOf, retryAfterOf } from "./requests.js"


const MARKER = "[data-lc-poll]"
const VISIT = "data-lc-poll-visit"
const SHORTEST = 1000
const BACKOFF = 4
const EDITING = "input, textarea, select, [contenteditable]:not([contenteditable='false'])"

const polls = new WeakMap()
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
  document.addEventListener("focusout", soon)
  document.addEventListener("close", soon, true)
  document.addEventListener("toggle", soon, true)
  document.addEventListener("lc-request:failed", (event) => {
    const poll = polls.get(event.target)
    if (!poll || event.detail.kind === "page") return
    event.preventDefault()
    if (event.detail.kind === "timeout") settle(event.target, false)
  })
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

function soon() {
  clearTimeout(timer)
  timer = setTimeout(tick, 0)
}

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
      if (paused(frame, modal)) continue
      if (!frame.hasAttribute("busy")) reload(frame)
      poll.due = now + wait(poll)
    }
    next = Math.min(next, poll.due)
  }
  if (Number.isFinite(next)) timer = setTimeout(tick, next - now)
}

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

function settle(frame, succeeded) {
  const poll = polls.get(frame)
  if (poll.settled) return
  poll.settled = true
  poll.failures = succeeded ? 0 : poll.failures + 1
  poll.due = performance.now() + wait(poll)
  poll.notBefore = 0
  soon()
}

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

function reload(frame) {
  if (frame.src) frame.reload()
  else frame.src = location.href
}
