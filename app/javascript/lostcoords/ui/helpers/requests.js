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
//   typed, and the region shows one toast with Retry; a form or a frame that has left the page has
//   nothing to retry, and its toast has no Retry, and one that leaves while its toast shows takes
//   the toast with it. A form's or a frame's 429 with no page of the app's own says to wait. A
//   frame answered without the frame, where a redirect led or what its own load found (a sign-in
//   page, a 404), becomes a visit to that page, after the frame dispatches lc-request:failed with
//   kind "page": there is no toast, and preventDefault() keeps the visit away. The target
//   dispatches lc-request:failed first with
//   { kind: "server" | "network" | "throttled" | "page", status, url, retry, form }, form being
//   the form whose submission failed, even once it has left the page, and null for a frame or a
//   visit; preventDefault() keeps the toast away. While the browser is offline the region shows that
//   instead. reportRequestFailure does the same for a request of the app's own. Turbo rejects a
//   promise nobody holds for a request with no answer, which the browser logs as an unhandled
//   "Failed to fetch": the kit handles it for each failure it reports. Without the region, Turbo's
//   failures are left as they are, logged.
// - Idempotency: a form's submission by any method but GET carries an Idempotency-Key header, a
//   random key. A request with no answer, or a 5xx, may still have been saved, so the form's next
//   submission (Retry, or Save pressed again) goes under the same key while nothing in it changed:
//   a server that honours the key answers it with the first result instead of saving twice. Once
//   the server answers below 500, or the form changes, the next submission is a new write with a
//   new key. data-lc-idempotency="false" on a form sends no key.

const TEMPLATE = '[data-slot="toast-region"] > template[data-lc-request-toasts]'
const RETRY = "[data-lc-request-retry]"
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
// The form submissions in flight.
const submissions = new Set()
// Submit buttons the kit turned from disabled to aria-disabled, to keep their focus.
const swapped = new WeakSet()
// Per form, the Idempotency-Key of its last submission that went unanswered or got a 5xx, with the
// body it was sent with.
const receipts = new WeakMap()
// Per toast, the request its Retry sends again; per Retry of a form or a frame, that form or frame.
const retries = new WeakMap()
const retryTargets = new WeakMap()
// Watches the page while a toast's Retry belongs to a form or a frame, for it to leave.
let targetWatch = null
// Per form, what puts back the change its failed submission sent, which Retry sends again: an
// optimistic form (helpers/optimistic) took it back as the submission failed.
const restorers = new WeakMap()
// Per answer, the form or frame that asked for it, which turbo:frame-missing doesn't say.
const askers = new WeakMap()
// The errors of the requests with no answer that the kit reports.
const reported = new WeakSet()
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
  document.addEventListener("turbo:frame-missing", frameMissing)
  document.addEventListener("turbo:before-stream-render", keepTemplate)
  document.addEventListener("turbo:load", () => {
    settle(document.documentElement)
    if (!navigator.onLine) wentOffline()
  })
  // A page Turbo kept for Back comes back with nothing in flight.
  document.addEventListener("turbo:before-render", ({ detail: { newBody } }) => {
    for (const element of newBody.querySelectorAll(`[${PENDING}]`)) element.removeAttribute(PENDING)
  })
  document.addEventListener("click", retryFromToast)
  addEventListener("unhandledrejection", (event) => {
    if (reported.has(event.reason)) event.preventDefault()
  })
  addEventListener("offline", wentOffline)
  addEventListener("online", cameOnline)
}

// Reports a request of the app's own that failed, as the kit reports Turbo's: target (or the
// document, once target has left the page) dispatches a cancelable lc-request:failed with
// { kind, status, url, retry, form }, form being target when it is a form, and unless a listener
// prevents it the region shows the toast for kind ("server", "network" or "throttled"), with Retry
// when retry is a function. Returns whether a toast shows.
export function reportRequestFailure(
  target,
  { kind = "server", status = null, url = null, retry = null } = {},
) {
  const from = target?.isConnected ? target : document
  const form = target instanceof HTMLFormElement ? target : null
  const event = new CustomEvent("lc-request:failed", {
    bubbles: true,
    cancelable: true,
    detail: { kind, status, url, retry, form },
  })
  from.dispatchEvent(event)
  return !event.defaultPrevented && showToast(kind, retry)
}

// The toast an optimistic form shows when the server refused a change it had shown (helpers/optimistic
// calls it), for an app's own script that puts such a change back. Returns whether the page has a
// region that reports requests. reportRequestFailure reports a request that failed.
export function showRevertedToast() {
  return showToast("reverted")
}

// Shows a request toast of the layout's region: server, network, throttled, offline or reverted.
// retry is what its Retry button does; without one the button is hidden. A kind already showing
// takes the new retry instead of showing twice. Returns whether the page has a region that reports
// requests.
function showToast(kind, retry = null) {
  const template = document.querySelector(TEMPLATE)
  if (!template) return false
  if (kind === "network" && showing(shown.offline)) {
    retryOnline = retry
    return true
  }
  if (showing(shown[kind])) {
    offerRetry(shown[kind], retry)
    watchTargets()
    return true
  }
  const toast = requestToast(template, kind)
  if (!toast) return false
  offerRetry(toast, retry)
  shown[kind] = toast
  template.parentElement.append(toast)
  watchTargets()
  return true
}

// The template holds a toast for each tone, whose message holds a line for each kind of that tone:
// its message and timeout, and whether it has Retry. A toast that goes by itself has no close
// button.
function requestToast(template, kind) {
  const line = template.content.querySelector(`[data-lc-request-toast="${kind}"]`)
  const base = line?.closest('[data-slot="toast"]')
  if (!base) return null
  const toast = base.cloneNode(true)
  const timeout = line.dataset.lcToastTimeoutValue
  toast.dataset.lcRequestToast = kind
  toast.dataset.lcToastTimeoutValue = timeout
  toast.querySelector('[data-slot="toast-message"]').textContent = line.textContent
  if (!line.hasAttribute("data-lc-request-retriable"))
    toast.querySelector('[data-slot="toast-action"]')?.remove()
  if (timeout !== "0") toast.querySelector('[data-slot="toast-close"]')?.remove()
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
  retries.set(toast, retry)
  const action = toast.querySelector(RETRY)?.closest('[data-slot="toast-action"]')
  if (action && action.hidden !== !retry) action.hidden = !retry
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

  if (target instanceof HTMLFormElement) sign(target, fetchOptions)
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
  submissions.add(formSubmission)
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
  submissions.delete(formSubmission)
  if (formSubmission.result?.fetchResponse?.statusCode < 500) receipts.delete(form)
  settle(form)
  if (submitter && swapped.has(submitter)) {
    swapped.delete(submitter)
    submitter.removeAttribute("aria-disabled")
  }
}

// --- Idempotency -----------------------------------------------------------------------------

// Puts the form's Idempotency-Key on a submission that writes: the key its last unanswered
// submission went under while the body is the same, or a new one.
function sign(form, fetchOptions) {
  if (fetchOptions.method === "GET" || form.dataset.lcIdempotency === "false") return

  const body = signature(fetchOptions.body)
  let receipt = receipts.get(form)
  if (receipt?.body !== body) {
    receipt = { key: newKey(), body }
    receipts.set(form, receipt)
  }
  fetchOptions.headers["Idempotency-Key"] = receipt.key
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

// A form or a frame that has left the page has nothing to send again: in its place is something
// the person has moved on to.
function retryFor({ kind, target, visit }) {
  if (kind === "visit") {
    const { location, action } = visit
    return () => Turbo.visit(location.href, { action })
  }
  if (!target.isConnected) return null
  const submitter = submitters.get(target)
  const retry =
    kind === "frame"
      ? () => target.isConnected && target.reload()
      : () => {
          if (!target.isConnected) return
          const restore = restorers.get(target)
          if (restore && !busy(target)) {
            restorers.delete(target)
            restore()
          }
          target.requestSubmit(
            submitter?.isConnected && submitter.form === target ? submitter : null,
          )
        }
  retryTargets.set(retry, target)
  return retry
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

function busy(form) {
  for (const { formElement } of submissions) if (formElement === form) return true
  return false
}

// Who sent a request: Turbo dispatches the events of a form the page has replaced while it was sent
// (the next card, a refreshed list) on <html>, as it does a visit's; the form is found among those
// in flight, by its request or by the address it answers from.
function sender(target, { request, response } = {}) {
  if (target !== document.documentElement) return target
  for (const { formElement: form, fetchRequest } of submissions) {
    if (form.isConnected) continue
    if (request ? fetchRequest === request : fetchRequest.url.href === response.url) return form
  }
  return target
}

// Left to Turbo, a 5xx renders the server's error page in place of the screen, or empties a frame.
// Below 500 the app answered on purpose (a 422 form) and Turbo renders it, except a 429 with no page
// of the app's own (head :too_many_requests), after which Turbo shows nothing.
function responded(event) {
  if (event.target.localName === "turbo-frame") settle(event.target)
  const { fetchResponse } = event.detail
  const target = sender(event.target, fetchResponse)
  askers.set(fetchResponse.response, target)
  if (fetchResponse.statusCode === 429) return throttled(target, fetchResponse)
  if (fetchResponse.statusCode < 500 || !reportsRequests()) return
  const request = owner(target)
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
  const { request: fetchRequest, error } = event.detail
  const request = owner(sender(event.target, { request: fetchRequest }), fetchRequest)
  if (!request) return

  // Turbo throws the error on, from a promise a frame, a form or a visit doesn't hold.
  if (error instanceof Error) reported.add(error)
  if (request.kind === "visit") event.preventDefault()
  keepScreen(request)
  setTimeout(() => {
    if (document.visibilityState === "hidden") return
    failed(request, { kind: "network", status: null, url: fetchRequest.url.href })
  }, NETWORK_GRACE)
}

async function throttled(target, fetchResponse) {
  const request = reportsRequests() && owner(target)
  if (request?.kind === "visit" || !request) return
  if ((await fetchResponse.responseHTML)?.trim()) return
  failed(request, { kind: "throttled", status: 429, url: fetchResponse.location.href })
}

// A frame answered without the frame. Where a redirect led (a sign-in page once a session has
// ended), or what the frame's own load found instead (a 404), is a page: it is visited afresh,
// since a frame's answer may have the app's bare frame layout. A page that isn't ok loads in full,
// so it runs under its own content security policy. Any other answer to a form has no page to show,
// and the frame stays as it was.
function frameMissing(event) {
  if (event.defaultPrevented || !reportsRequests()) return
  const { response } = event.detail
  const asker = askers.get(response) ?? event.target
  const request = owner(asker)
  event.preventDefault()

  if (response.status === 429) {
    failed(request, { kind: "throttled", status: 429, url: response.url })
  } else if (response.status < 500 && (response.redirected || asker === event.target)) {
    pageFailed(event.target, asker, response)
  } else {
    failed(request, { kind: "server", status: response.status, url: response.url })
  }
}

// The page a frame's answer led to is visited, unless a listener of lc-request:failed (kind "page")
// takes it over. A form that asked is the event's form.
function pageFailed(frame, asker, response) {
  const form = asker instanceof HTMLFormElement ? asker : null
  const event = new CustomEvent("lc-request:failed", {
    bubbles: true,
    cancelable: true,
    detail: { kind: "page", status: response.status, url: response.url, retry: null, form },
  })
  if (!frame.dispatchEvent(event)) return
  if (response.ok) Turbo.visit(response.url)
  else location.assign(response.url)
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

// A 429 is not sent again at once: the person waits, then sends it themselves.
function failed(request, detail) {
  const retry = detail.kind === "throttled" ? null : retryFor(request)
  reportRequestFailure(request.target, { ...detail, retry })
}

function retryFromToast(event) {
  const button = event.target.closest?.("[data-lc-request-retry]")
  const toast = button?.closest('[data-slot="toast"]')
  if (toast) retries.get(toast)?.()
}

// A stream that updates the region (a flash toast in its place) replaces the template the failure
// toasts come from, which has to stay a child of the region: it is put back.
function keepTemplate(event) {
  const template = document.querySelector(TEMPLATE)
  if (!template) return
  const region = template.parentElement
  const render = event.detail.render
  event.detail.render = async (stream) => {
    await render(stream)
    if (!template.isConnected && region.isConnected) region.prepend(template)
  }
}

// --- Offline ---------------------------------------------------------------------------------

function wentOffline() {
  if (!showing(shown.offline)) showToast("offline")
}

function cameOnline() {
  leave(shown.offline)
  shown.offline = null
  const retry = retryOnline
  retryOnline = null
  if (retry) showToast("network", retry)
}

// As lc-toast's dismiss: it fades, then leaves.
function leave(toast) {
  if (!showing(toast)) return
  toast.setAttribute("data-leaving", "")
  Promise.allSettled(toast.getAnimations().map((animation) => animation.finished)).then(() =>
    toast.remove(),
  )
}
