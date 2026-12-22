import { announceRequestFailure } from "lostcoords/ui/helpers/request_failure"
import { makeToast } from "lostcoords/ui/helpers/toast"

// The kit's half of every request that is no host's: the failure toasts with Retry, the offline
// toast, the Idempotency-Key logic and the limits' parsing. What follows a host's requests (pending
// state, limits, failures, keys on a form's submission) is the host's half: hosts/turbo/requests.
// `import "lostcoords/ui"` calls delegateRequests; calling it again does nothing.

export const TEMPLATE = '[data-slot="toast-region"] > template[data-lc-request-toasts]'
const RETRY = "[data-lc-request-retry]"
const UNITS = { ms: 1, s: 1000, m: 60_000 }
const LEAST_WAIT = 1
const MOST_WAIT = 600

let delegated = false
// Per form, the Idempotency-Key of its last submission that went unanswered or got a 5xx, with the
// body it was sent with.
export const receipts = new WeakMap()
// Per toast, the request its Retry sends again; per Retry of a form or a frame, that form or frame.
const retries = new WeakMap()
// Per toast, the timer that shows its Retry once the wait is over.
const waits = new WeakMap()
export const retryTargets = new WeakMap()
const retrying = new WeakMap()
// Watches the page while a toast's Retry belongs to a form or a frame, for it to leave.
let targetWatch = null
// Per form, what puts back the change its failed submission sent, which Retry sends again: an
// optimistic form (helpers/optimistic) took it back as the submission failed.
export const restorers = new WeakMap()
// The errors of the requests with no answer that the kit reports.
export const reported = new WeakSet()
// The failure and offline toasts showing, by kind, and the Retry a network failure left while the
// offline toast was up.
const shown = {}
let retryOnline = null

export function delegateRequests() {
  if (delegated) return
  delegated = true

  document.addEventListener("click", retryFromToast)
  addEventListener("unhandledrejection", (event) => {
    if (reported.has(event.reason)) event.preventDefault()
  })
  addEventListener("offline", wentOffline)
  addEventListener("online", cameOnline)
  document.addEventListener("lc:arrive", ({ detail: { kind } }) => {
    if (kind === "load" && !navigator.onLine) wentOffline()
  })
}

// Reports a request of the app's own that failed, as the kit reports Turbo's: target (or the
// document, once target has left the page) dispatches a cancelable lc-request:failed with
// { kind, status, url, retry, form }, form being target when it is a form, and unless a listener
// prevents it the region shows the toast for kind ("server", "network", "timeout", "session",
// "too_large", "throttled" or "unavailable"), with Retry when retry is a function, and a wait of
// retryAfter seconds before Retry shows for a "throttled" or an "unavailable". Returns whether a toast shows.
export function reportRequestFailure(
  target,
  { kind = "server", status = null, url = null, retry = null, retryAfter = null } = {},
) {
  const form = target instanceof HTMLFormElement ? target : null
  const event = announceRequestFailure(target, { kind, status, url, retry, retryAfter })
  finishRetry(target, event.defaultPrevented ? null : kind)
  return (
    !event.defaultPrevented &&
    showRequestToast(kind, retry, { retryAfter, draft: form?.hasAttribute("data-lc-draft") })
  )
}

// The toast an optimistic form shows when the server refused a change it had shown (helpers/optimistic
// calls it), for an app's own script that puts such a change back. Returns whether the page has a
// region that reports requests. reportRequestFailure reports a request that failed.
export function showRevertedToast() {
  return showRequestToast("reverted")
}

// Shows a request toast of the layout's region: server, network, timeout, session, too_large,
// throttled, unavailable, offline or reverted. retry is what its Retry button does; without one
// the button is hidden. A throttled or unavailable one with retryAfter says how long to wait and
// shows Retry once that has passed. A kind already showing takes the new retry instead of showing
// twice. Returns whether the page has a region that reports requests.
function showRequestToast(kind, retry = null, { retryAfter = null, draft = false } = {}) {
  const template = document.querySelector(TEMPLATE)
  if (!template) return false
  if (kind === "network" && showing(shown.offline)) {
    retryOnline = retry
    return true
  }
  const wait = kind === "unavailable" || (kind === "throttled" && retryAfter) ? retryAfter : 0
  const key = kind === "throttled" && wait ? "throttled_wait" : kind
  if (showing(shown[key])) {
    offerRetry(shown[key], wait ? null : retry)
    if (wait) offerAfter(shown[key], retry, wait, template)
    watchTargets()
    return true
  }
  const toast = requestToast(template, key, { draft, wait })
  if (!toast) return false
  offerRetry(toast, wait ? null : retry)
  shown[key] = toast
  template.parentElement.append(toast)
  if (wait) offerAfter(toast, retry, wait, template)
  watchTargets()
  return true
}

// Retry shows once the wait has passed, and the message says so.
function offerAfter(toast, retry, seconds, template) {
  clearTimeout(waits.get(toast))
  waits.set(
    toast,
    setTimeout(() => {
      if (!showing(toast)) return
      toast.querySelector('[data-slot="toast-message"]').textContent =
        template.dataset.lcRequestReady
      offerRetry(toast, retry)
    }, seconds * 1000),
  )
}

function duration(seconds) {
  const [value, unit] = seconds >= 60 ? [Math.ceil(seconds / 60), "minute"] : [seconds, "second"]
  const language = document.documentElement.lang || undefined
  return new Intl.NumberFormat(language, { style: "unit", unit, unitDisplay: "long" }).format(value)
}

// The template holds a toast for each tone, whose message holds a line for each kind of that tone:
// its message and timeout, and whether it has Retry. A toast that goes by itself has no close
// button.
function requestToast(template, kind, { draft = false, wait = 0 } = {}) {
  const line = template.content.querySelector(`[data-lc-request-toast="${kind}"]`)
  const base = line?.closest('[data-slot="toast"]')
  if (!base) return null
  const message =
    draft && line.dataset.lcRequestDraft ? line.dataset.lcRequestDraft : line.textContent
  const toast = makeToast(
    base,
    message.replace("{time}", wait ? duration(wait) : ""),
    Number(line.dataset.lcToastTimeout),
  )
  toast.dataset.lcRequestToast = kind
  if (!line.hasAttribute("data-lc-request-retriable"))
    toast.querySelector('[data-slot="toast-action"]')?.remove()
  else if (line.dataset.lcRequestAction)
    toast.querySelector(RETRY).textContent = line.dataset.lcRequestAction
  return toast
}

// Has the form's next Retry call restore() first, so it sends what failed rather than what the form
// went back to. The kit's own: helpers/optimistic calls it.
export function restoreOnRetry(form, restore) {
  restorers.set(form, restore)
}

// A Retry whose form or frame has already left has nothing to send.
function offerRetry(toast, retry) {
  if (retryTargets.get(retry)?.isConnected === false) retry = null
  const previous = retryTargets.get(retries.get(toast))
  if (previous && retrying.get(previous) === toast)
    finishRetry(previous, toast.dataset.lcRequestToast)
  retries.set(toast, retry)
  const action = toast.querySelector(RETRY)?.closest('[data-slot="toast-action"]')
  if (action && action.hidden !== !retry) action.hidden = !retry
}

export function reportsRequests() {
  return document.querySelector(TEMPLATE) !== null
}

function showing(toast) {
  return Boolean(toast?.isConnected && !toast.hasAttribute("data-leaving"))
}

// Parses "500ms", "15s" or "2m" to milliseconds; 0 for anything else.
export function durationOf(value) {
  const match = value?.trim().match(/^(\d+(?:\.\d+)?)(ms|s|m)$/)
  return match ? Number(match[1]) * UNITS[match[2]] : 0
}

// Whether a form's body carries a file the person picked.
export const carriesFile = (body) =>
  body instanceof FormData && [...body.values()].some((part) => part instanceof File && part.size)

const quoted = (key) => `"${key}"`

// The Idempotency-Key header's value for a write an app sends itself (its own fetch), as the kit
// sends a form's: the key the same scope (a form, or any element that stands for the write) last
// sent for the same body while that went unanswered, or a 5xx, or a new one. body is the string,
// FormData or URLSearchParams to be sent. Once the answer is below 500, call idempotencyKeyDone(scope),
// so the next write is new.
export function idempotencyKeyFor(scope, body) {
  const signed = signature(body)
  let receipt = receipts.get(scope)
  if (receipt?.body !== signed) {
    receipt = { key: newKey(), body: signed }
    receipts.set(scope, receipt)
  }
  return quoted(receipt.key)
}

export function idempotencyKeyDone(scope) {
  receipts.delete(scope)
}

// What a submission sends, as a string to compare. Rails masks the CSRF token afresh on each
// render, so it is left out; a file counts by its name, size and date.
function signature(body) {
  if (!body?.entries) return String(body ?? "")
  const token = document.querySelector('meta[name="csrf-param"]')?.content
  const entries = [...body.entries()].filter(([name]) => name !== token)
  return JSON.stringify(
    entries.map(([name, value]) =>
      typeof value === "string"
        ? [name, value]
        : [name, value.name, value.size, value.lastModified],
    ),
  )
}

// A version 4 UUID. crypto.randomUUID needs a secure context, which an app's own address in
// development may not be.
function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

// A toast whose Retry belongs to a form or a frame that has left the page (the next card, a
// refreshed list, another page) has nothing left to retry, and goes. The page is watched only while
// such a toast shows.
function watchTargets() {
  const watched = Object.values(shown).some(
    (toast) => showing(toast) && retryTargets.has(retries.get(toast)),
  )
  if (!watched) {
    targetWatch?.disconnect()
    targetWatch = null
  } else if (!targetWatch) {
    targetWatch = new MutationObserver(targetsMoved)
    targetWatch.observe(document.documentElement, { childList: true, subtree: true })
  }
}

function targetsMoved() {
  for (const toast of Object.values(shown)) {
    if (showing(toast) && retryTargets.get(retries.get(toast))?.isConnected === false) leave(toast)
  }
  watchTargets()
}

// The seconds a Retry-After says to wait (a number of seconds, or a date), between 1 s and 10 min;
// null when there is none.
export function retryAfterOf(headers) {
  const value = headers?.get("Retry-After")?.trim()
  if (!value) return null
  const seconds = /^\d+$/.test(value) ? Number(value) : (Date.parse(value) - Date.now()) / 1000
  return Number.isFinite(seconds)
    ? Math.min(MOST_WAIT, Math.max(LEAST_WAIT, Math.ceil(seconds)))
    : null
}

// Keep the button's width and focus through a retry. Only the same failure reuses this toast.
export function finishRetry(target, failure = null) {
  const toast = retrying.get(target)
  if (!toast) return
  retrying.delete(target)
  const button = toast.querySelector(RETRY)
  button.removeAttribute("aria-busy")
  button.removeAttribute("aria-disabled")
  if (toast.dataset.lcRequestToast !== failure) leave(toast)
}

function retryFromToast(event) {
  const button = event.target.closest?.(RETRY)
  const toast = button?.closest('[data-slot="toast"]')
  const retry = retries.get(toast)
  if (!retry || !showing(toast) || button.hasAttribute("aria-busy")) return
  const target = retryTargets.get(retry)
  if (!target) {
    leave(toast)
    return retry()
  }
  retrying.set(target, toast)
  button.setAttribute("aria-disabled", "true")
  button.setAttribute("aria-busy", "true")
  if (retry() === false) finishRetry(target, toast.dataset.lcRequestToast)
}

function wentOffline() {
  if (!showing(shown.offline)) showRequestToast("offline")
}

function cameOnline() {
  leave(shown.offline)
  shown.offline = null
  const retry = retryOnline
  retryOnline = null
  if (retry) showRequestToast("network", retry)
}

// As lc-toast's dismiss: it fades, then leaves.
function leave(toast) {
  if (!showing(toast)) return
  toast.setAttribute("data-leaving", "")
  Promise.allSettled(toast.getAnimations().map((animation) => animation.finished)).then(() =>
    toast.remove(),
  )
}
