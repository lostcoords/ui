import { Turbo } from "@hotwired/turbo-rails"

// The kit's half of every Turbo request, through listeners on the document. `import "lostcoords/ui"`
// calls delegateRequests; calling it again does nothing.
//
// - Pending: the link, form or frame whose request is in flight carries data-lc-pending, which the
//   variant lc-pending: styles. Turbo marks forms, frames and <html> aria-busy, and links nothing.
// - Focus: a submit button Turbo disables while its form is busy keeps the focus it had, as
//   aria-disabled="true", which the kit already makes inert to a click.
// - Failures, once the layout renders lc_toast_region(requests: true): a form, frame or visit whose
//   request fails (a 5xx, or no answer at all) leaves the screen as it was, with what the person
//   typed, and the region shows one toast with Retry. The target dispatches lc-request:failed first
//   with { kind: "server" | "network", status, url, retry }; preventDefault() keeps the toast away.
//   While the browser is offline the region shows that instead.

const TEMPLATE = '[data-slot="toast-region"] > template[data-lc-request-toasts]'
const PENDING = "data-lc-pending"
// Safari ends a page's requests as it leaves, and reports each as a network failure: the wait lets
// the page go first, taking the timer with it.
const NETWORK_GRACE = 300

let delegated = false
// The link pressed in this task, whose request starts before the task ends.
let pressed = null
// Per form, frame or <html>, the link that started its request in flight.
const links = new WeakMap()
// Per form, the button that sent the submission in flight.
const submitters = new WeakMap()
// Submit buttons the kit turned from disabled to aria-disabled, to keep their focus.
const swapped = new WeakSet()
// Per toast, the request its Retry sends again.
const retries = new WeakMap()
// The failure and offline toasts showing, by kind, and the Retry a network failure left while the
// offline toast was up.
const shown = {}
let retryOnline = null

export function delegateRequests() {
  if (delegated) return
  delegated = true

  document.addEventListener("click", press, { capture: true })
  document.addEventListener("submit", noteFocus, { capture: true })
  document.addEventListener("turbo:before-fetch-request", requestStarted)
  document.addEventListener("turbo:before-fetch-response", responded)
  document.addEventListener("turbo:fetch-request-error", errored)
  document.addEventListener("turbo:submit-start", submitStarted)
  document.addEventListener("turbo:submit-end", submitEnded)
  document.addEventListener("turbo:load", () => {
    settle(document.documentElement)
    if (!navigator.onLine) wentOffline()
  })
  // A page Turbo kept for Back comes back with nothing in flight.
  document.addEventListener("turbo:before-render", ({ detail: { newBody } }) => {
    for (const element of newBody.querySelectorAll(`[${PENDING}]`)) element.removeAttribute(PENDING)
  })
  document.addEventListener("click", retryFromToast)
  addEventListener("offline", wentOffline)
  addEventListener("online", cameOnline)
}

// Shows a request toast of the layout's region: server, network, offline or reverted. retry is what
// its Retry button does. A kind already showing takes the new retry instead of showing twice.
// Returns whether the page has a region that reports requests.
export function showRequestToast(kind, retry = null) {
  const template = document.querySelector(TEMPLATE)
  if (!template) return false
  if (kind === "network" && showing(shown.offline)) {
    retryOnline = retry
    return true
  }
  if (showing(shown[kind])) {
    retries.set(shown[kind], retry)
    return true
  }
  const toast = template.content.querySelector(`[data-lc-request-toast="${kind}"]`)?.cloneNode(true)
  if (!toast) return false
  retries.set(toast, retry)
  shown[kind] = toast
  template.parentElement.append(toast)
  return true
}

function reportsRequests() {
  return document.querySelector(TEMPLATE) !== null
}

function showing(toast) {
  return Boolean(toast?.isConnected && !toast.hasAttribute("data-leaving"))
}

// --- Pending ---------------------------------------------------------------------------------

function press(event) {
  const link = event.target.closest?.("a[href]")
  if (!link) return
  pressed = link
  setTimeout(() => {
    if (pressed === link) pressed = null
  })
}

// A Turbo prefetch is nobody's request: its target is the link hovered, not a frame or a form.
function requestStarted(event) {
  const target = event.target
  const { url, fetchOptions } = event.detail
  if (target.localName === "a" || fetchOptions.headers?.["X-Sec-Purpose"] === "prefetch") return

  if (target.localName === "turbo-frame") target.setAttribute(PENDING, "")
  const link = pressed && sameAddress(pressed.href, url) ? pressed : null
  const previous = links.get(target)
  if (previous && previous !== link) previous.removeAttribute(PENDING)
  if (link) {
    links.set(target, link)
    link.setAttribute(PENDING, "")
  } else {
    links.delete(target)
  }
}

function sameAddress(href, url) {
  const a = new URL(href, document.baseURI)
  const b = new URL(url, document.baseURI)
  a.hash = b.hash = ""
  return a.href === b.href
}

function settle(target) {
  target.removeAttribute(PENDING)
  links.get(target)?.removeAttribute(PENDING)
  links.delete(target)
}

let focusedAtSubmit = null
function noteFocus() {
  focusedAtSubmit = document.activeElement
}

// Turbo disables the button that sent a form, and a disabled button drops the focus a keyboard
// user had on it. It stays enabled with aria-disabled instead.
function submitStarted({ detail: { formSubmission } }) {
  const { formElement: form, submitter } = formSubmission
  form.setAttribute(PENDING, "")
  submitters.set(form, submitter)
  if (!submitter?.disabled) return
  if (submitter !== document.activeElement && submitter !== focusedAtSubmit) return

  submitter.disabled = false
  submitter.setAttribute("aria-disabled", "true")
  swapped.add(submitter)
  if (document.activeElement !== submitter) submitter.focus({ preventScroll: true })
}

function submitEnded({ detail: { formSubmission } }) {
  const { formElement: form, submitter } = formSubmission
  settle(form)
  if (submitter && swapped.has(submitter)) {
    swapped.delete(submitter)
    submitter.removeAttribute("aria-disabled")
  }
}

// --- Failures --------------------------------------------------------------------------------

// What a request belongs to: a form, a frame, or the visit in progress. A visit that has already
// shown a cached preview has changed the page, so it is left to Turbo.
function owner(target, request = null) {
  if (target instanceof HTMLFormElement) return { kind: "form", target }
  if (target.localName === "turbo-frame") return { kind: "frame", target }
  if (target !== document.documentElement) return null

  const visit = Turbo.session?.navigator?.currentVisit
  if (visit?.state !== "started" || !visit.request || visit.action === "restore") return null
  if (request && visit.request !== request) return null
  if (visit.historyChanged || target.hasAttribute("data-turbo-preview")) return null
  return { kind: "visit", target, visit }
}

function retryFor({ kind, target, visit }) {
  if (kind === "frame") return () => target.isConnected && target.reload()
  if (kind === "visit") {
    const { location, action } = visit
    return () => Turbo.visit(location.href, { action })
  }
  const submitter = submitters.get(target)
  return () => {
    if (!target.isConnected) return
    target.requestSubmit(submitter?.isConnected && submitter.form === target ? submitter : null)
  }
}

// Left to Turbo, a 5xx renders the server's error page in place of the screen, or empties a frame.
// Below 500 the app answered on purpose (a 422 form) and Turbo renders it.
function responded(event) {
  if (event.target.localName === "turbo-frame") settle(event.target)
  const { fetchResponse } = event.detail
  if (fetchResponse.statusCode < 500 || !reportsRequests()) return
  const request = owner(event.target)
  if (!request) return

  event.preventDefault()
  keepScreen(request)
  failed(request, {
    kind: "server",
    status: fetchResponse.statusCode,
    url: fetchResponse.location.href,
  })
}

// Left to Turbo, a visit with no answer reloads the page, which shows the browser's own error and
// loses what was typed. A form's or a frame's changes nothing, so Turbo still logs it.
function errored(event) {
  if (event.target.localName === "turbo-frame") settle(event.target)
  if (!reportsRequests()) return
  const { request: fetchRequest } = event.detail
  const request = owner(event.target, fetchRequest)
  if (!request) return

  if (request.kind === "visit") event.preventDefault()
  keepScreen(request)
  setTimeout(() => {
    if (document.visibilityState === "hidden") return
    failed(request, { kind: "network", status: null, url: fetchRequest.url.href })
  }, NETWORK_GRACE)
}

// A visit that will not render ends where it is: no progress bar, nothing busy. A frame whose load
// failed still names the address in its src; marked complete, a copy restored by Back keeps what
// it showed instead of loading that address again.
function keepScreen({ kind, target, visit }) {
  if (kind === "frame") target.setAttribute("complete", "")
  if (kind !== "visit") return

  visit.cancel()
  Turbo.session.adapter.visitFailed?.(visit)
  target.removeAttribute("aria-busy")
  target.removeAttribute("data-turbo-visit-direction")
  settle(target)
}

function failed(request, detail) {
  const retry = retryFor(request)
  const from = request.target.isConnected ? request.target : document
  const event = new CustomEvent("lc-request:failed", {
    bubbles: true,
    cancelable: true,
    detail: { ...detail, retry },
  })
  from.dispatchEvent(event)
  if (!event.defaultPrevented) showRequestToast(detail.kind, retry)
}

function retryFromToast(event) {
  const button = event.target.closest?.("[data-lc-request-retry]")
  const toast = button?.closest('[data-slot="toast"]')
  if (toast) retries.get(toast)?.()
}

// --- Offline ---------------------------------------------------------------------------------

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
