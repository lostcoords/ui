import { announceRequestFailure } from "./request_failure.js"
import { makeToast } from "./toast.js"


export const TEMPLATE = '[data-slot="toast-region"] > template[data-lc-request-toasts]'
const RETRY = "[data-lc-request-retry]"
const UNITS = { ms: 1, s: 1000, m: 60_000 }
const LEAST_WAIT = 1
const MOST_WAIT = 600

let delegated = false
export const receipts = new WeakMap()
const retries = new WeakMap()
const waits = new WeakMap()
export const retryTargets = new WeakMap()
let targetWatch = null
export const restorers = new WeakMap()
export const reported = new WeakSet()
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

export function reportRequestFailure(
  target,
  { kind = "server", status = null, url = null, retry = null, retryAfter = null } = {},
) {
  const form = target instanceof HTMLFormElement ? target : null
  const event = announceRequestFailure(target, { kind, status, url, retry, retryAfter })
  return (
    !event.defaultPrevented &&
    showRequestToast(kind, retry, { retryAfter, draft: form?.hasAttribute("data-lc-draft") })
  )
}

export function showRevertedToast() {
  return showRequestToast("reverted")
}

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

export function restoreOnRetry(form, restore) {
  restorers.set(form, restore)
}

function offerRetry(toast, retry) {
  if (retryTargets.get(retry)?.isConnected === false) retry = null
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

export function durationOf(value) {
  const match = value?.trim().match(/^(\d+(?:\.\d+)?)(ms|s|m)$/)
  return match ? Number(match[1]) * UNITS[match[2]] : 0
}

export const carriesFile = (body) =>
  body instanceof FormData && [...body.values()].some((part) => part instanceof File && part.size)

const quoted = (key) => `"${key}"`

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

function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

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

export function retryAfterOf(headers) {
  const value = headers?.get("Retry-After")?.trim()
  if (!value) return null
  const seconds = /^\d+$/.test(value) ? Number(value) : (Date.parse(value) - Date.now()) / 1000
  return Number.isFinite(seconds)
    ? Math.min(MOST_WAIT, Math.max(LEAST_WAIT, Math.ceil(seconds)))
    : null
}

function retryFromToast(event) {
  const button = event.target.closest?.("[data-lc-request-retry]")
  const toast = button?.closest('[data-slot="toast"]')
  if (toast) retries.get(toast)?.()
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

function leave(toast) {
  if (!showing(toast)) return
  toast.setAttribute("data-leaving", "")
  Promise.allSettled(toast.getAnimations().map((animation) => animation.finished)).then(() =>
    toast.remove(),
  )
}
