import { Turbo } from "@hotwired/turbo-rails"
import {
  carriesFile,
  durationOf,
  finishRetry,
  idempotencyKeyFor,
  receipts,
  reported,
  reportRequestFailure,
  reportsRequests,
  restorers,
  retryAfterOf,
  retryTargets,
} from "lostcoords/ui/helpers/requests"
import { BASES } from "lostcoords/ui/helpers/toast"

// Turbo's half of requests; the core is helpers/requests.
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
//   request still pending after 10 s carries data-lc-slow (the variant lc-slow:), and after 40 s
//   the kit cancels it and reports kind "timeout" with Retry, under the same Idempotency-Key.
//   data-lc-timeout="90s" on a form, link or frame sets that limit and "none" removes it; a form
//   that sends a file has none unless it says so, because fetch can't tell a slow upload from a
//   hung answer. An error answer that isn't the app's own page (a page without the layout's toast
//   region: public/422.html, a proxy's 413 or 408, an empty body) leaves the form or the frame as
//   it was and is reported: "session" for a 401, 403 or an expired CSRF token (a 422 that says
//   Lc-Failure: session, or whose page isn't the app's), whose toast offers Reload, "too_large"
//   for a 413, and "server" for the rest. A 429 or a 503 that says Retry-After (seconds or a
//   date, kept between 1 s and 10 min) is kind "throttled" or "unavailable", and its toast says
//   how long to wait and offers Retry once that has passed. A frame answered without the frame, where a redirect led or what its own load found (a sign-in
//   page, a 404), becomes a visit to that page, after the frame dispatches lc-request:failed with
//   kind "page": there is no toast, and preventDefault() keeps the visit away. The target
//   dispatches lc-request:failed first with
//   { kind: "server" | "network" | "timeout" | "session" | "too_large" | "throttled" |
//   "unavailable" | "page", status, url, retry, retryAfter, form }, form being the form whose
//   submission failed, even once it has left the page, and null for a frame or a visit, and
//   retryAfter the seconds the server asked to wait, or null; preventDefault() keeps the toast away. While the browser is offline the region shows that
//   instead. reportRequestFailure does the same for a request of the app's own. Turbo rejects a
//   promise nobody holds for a request with no answer, which the browser logs as an unhandled
//   "Failed to fetch": the kit handles it for each failure it reports. Without the region, Turbo's
//   failures are left as they are, logged.
// - Idempotency: a form's submission by any method but GET carries an Idempotency-Key header, a
//   random key, sent as the Structured Field string the Idempotency-Key draft names (quoted). A request with no answer, or a 5xx, may still have been saved, so the form's next
//   submission (Retry, or Save pressed again) goes under the same key while nothing in it changed:
//   a server that honours the key answers it with the first result instead of saving twice. Once
//   the server answers below 500, or the form changes, the next submission is a new write with a
//   new key. data-lc-idempotency="false" on a form sends no key. A 409 that says Lc-Failure:
//   processing (the first request under that key is still running) is sent once more, after
//   Retry-After or 1 s, under the same key: the only write the kit sends again by itself.
//   idempotencyKeyFor gives an app's own fetch the same key logic.

const PENDING = "data-lc-pending"
const LEAST_WAIT = 1
// Safari ends a page's requests as it leaves, and reports each as a network failure: the wait lets
// the page go first, taking the timer with it.
const NETWORK_GRACE = 300
// Nielsen's limit for keeping a person's attention; Turbo's progress bar covers the seconds before.
const SLOW = 10_000
// Above kamal-proxy's 30 s target timeout, so a proxy's own 504 comes first.
const TIMEOUT = 40_000
const SLOW_ATTRIBUTE = "data-lc-slow"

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
// Per answer, the form or frame that asked for it, which turbo:frame-missing doesn't say.
const askers = new WeakMap()
// Per form, frame or <html>, the timers of the request in flight and what carries data-lc-slow.
const inflight = new Map()
// The forms whose 409 "still processing" has been sent once more.
const reprocessed = new WeakSet()

document.addEventListener("click", press, { capture: true })
document.addEventListener("submit", noteFocus, { capture: true })
document.addEventListener("turbo:before-fetch-request", requestStarted)
document.addEventListener("turbo:before-fetch-response", responded)
document.addEventListener("turbo:fetch-request-error", errored)
document.addEventListener("turbo:submit-start", submitStarted)
document.addEventListener("turbo:submit-end", submitEnded)
document.addEventListener("turbo:frame-missing", frameMissing)
document.addEventListener("turbo:before-stream-render", keepTemplate)
document.addEventListener("lc:arrive", ({ detail: { kind } }) => {
  if (kind === "load") settle(document.documentElement)
})
// A page the host kept for Back comes back with nothing in flight.
document.addEventListener("lc:leave", ({ detail: { incoming } }) => {
  for (const element of incoming?.querySelectorAll(`[${PENDING}]`) ?? [])
    element.removeAttribute(PENDING)
})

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
  watch(target, link, event.detail)
}

// The request's limit in milliseconds: data-lc-timeout on the link, or on the form or frame (or
// what holds it), "none" for no limit; else none for a form sending files, or 40 s.
function limitOf(target, link, body) {
  const value = (link?.closest("[data-lc-timeout]") ?? target.closest("[data-lc-timeout]"))
    ?.getAttribute("data-lc-timeout")
    ?.trim()
  if (value === "none") return 0
  return durationOf(value) || (carriesFile(body) ? 0 : TIMEOUT)
}

// Marks the request slow after 10 s, and ends it after its limit. The limit cancels Turbo's own
// fetch through the signal the request carries, which Turbo takes for its own abort: it says nothing
// and finishes the request, and the kit reports the timeout. Without the layout's region there is
// nobody to tell, so the request is left to wait as Turbo has it.
function watch(target, link, { fetchOptions, url }) {
  unwatch(target)
  const marked = link && target === document.documentElement ? [link] : [target, link]
  const record = { marked: marked.filter(Boolean), url: url.href }
  record.slow = setTimeout(() => {
    for (const element of record.marked) element.setAttribute(SLOW_ATTRIBUTE, "")
  }, SLOW)
  inflight.set(target, record)

  const limit = limitOf(target, link, fetchOptions.body)
  if (!limit || !reportsRequests()) return
  const controller = new AbortController()
  const original = fetchOptions.signal
  if (original?.aborted) controller.abort()
  else
    original?.addEventListener(
      "abort",
      () => {
        controller.abort()
        if (inflight.get(target) === record) unwatch(target)
      },
      { once: true },
    )
  fetchOptions.signal = controller.signal
  record.timeout = setTimeout(() => timedOut(target, record, fetchOptions, controller), limit)
}

function unwatch(target) {
  const record = inflight.get(target)
  if (!record) return
  clearTimeout(record.slow)
  clearTimeout(record.timeout)
  for (const element of record.marked) element.removeAttribute(SLOW_ATTRIBUTE)
  inflight.delete(target)
}

function timedOut(target, record, fetchOptions, controller) {
  const visit = Turbo.session?.navigator?.currentVisit
  const request =
    target !== document.documentElement
      ? owner(target)
      : visit?.request?.fetchOptions === fetchOptions
        ? owner(target, visit.request)
        : null
  controller.abort()
  unwatch(target)
  if (!request) return settle(target)
  keepScreen(request)
  failed(request, { kind: "timeout", status: null, url: record.url })
}

function sameAddress(href, url) {
  const a = new URL(href, document.baseURI)
  const b = new URL(url, document.baseURI)
  a.hash = b.hash = ""
  return a.href === b.href
}

function settle(target) {
  unwatch(target)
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
  const answer = formSubmission.result?.fetchResponse
  if (answer?.statusCode < 500 && !stillProcessing(answer)) receipts.delete(form)
  if (answer && !stillProcessing(answer)) reprocessed.delete(form)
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

  fetchOptions.headers["Idempotency-Key"] = idempotencyKeyFor(form, fetchOptions.body)
}

// The server's 409 for a key whose first request is still running.
const stillProcessing = (answer) =>
  answer.statusCode === 409 && answer.header("Lc-Failure") === "processing"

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
    const retry = () => Turbo.visit(location.href, { action })
    retryTargets.set(retry, target)
    return retry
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
          // Native validation can stop a retry before Turbo sees a submit event.
          let submitted = false
          const mark = () => {
            submitted = true
          }
          target.addEventListener("submit", mark, true)
          try {
            target.requestSubmit(
              submitter?.isConnected && submitter.form === target ? submitter : null,
            )
            return submitted
          } finally {
            target.removeEventListener("submit", mark, true)
          }
        }
  retryTargets.set(retry, target)
  return retry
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
// Below 500 the app answered on purpose (a 422 form) and Turbo renders it, unless the answer isn't
// the app's page (refused).
function responded(event) {
  const frame = event.target.localName === "turbo-frame"
  if (frame) settle(event.target)
  const { fetchResponse } = event.detail
  const target = sender(event.target, fetchResponse)
  unwatch(target)
  askers.set(fetchResponse.response, target)
  const status = fetchResponse.statusCode
  if (status < 400 || !reportsRequests()) return finishRetry(target)
  const request = owner(target)
  if (!request) return

  if (status === 409 && stillProcessing(fetchResponse) && request.kind === "form")
    return processing(event, request, fetchResponse)
  if (status < 500) return refused(event, request, fetchResponse).finally(() => finishRetry(target))
  event.preventDefault()
  keepScreen(request)
  const retryAfter = retryAfterOf(fetchResponse.response.headers)
  failed(request, {
    kind: status === 503 && retryAfter ? "unavailable" : "server",
    status,
    url: fetchResponse.location.href,
    retryAfter,
  })
}

// The request whose first send is still running under its key: the answer isn't shown, and the
// form is sent once more under the same key after Retry-After, or 1 s. A second such answer is
// a failure like any other.
function processing(event, request, fetchResponse) {
  const form = request.target
  event.preventDefault()
  const url = fetchResponse.location.href
  if (reprocessed.has(form)) {
    reprocessed.delete(form)
    keepScreen(request)
    return failed(request, { kind: "server", status: 409, url })
  }
  reprocessed.add(form)
  const wait = (retryAfterOf(fetchResponse.response.headers) ?? LEAST_WAIT) * 1000
  setTimeout(() => retryFor(request)?.(), wait)
}

// What failed with an answer below 500 that isn't a page of the app's (an expired session or CSRF
// token, a proxy's 413 or 408, a 429, public/4xx.html). The kind comes from the status, or from
// the Lc-Failure header the kit's concern sends; a 422 or 401 or 403 whose page isn't the app's is
// an expired session.
function refusalOf(response, { foreign }) {
  const status = response.status ?? response.statusCode
  const headers = response.headers ?? response.response.headers
  const failure = headers.get("Lc-Failure")
  const url = response.url ?? response.location.href
  const retryAfter = retryAfterOf(headers)
  let kind = "server"
  if (failure === "session" || status === 401 || status === 403 || (status === 422 && foreign))
    kind = "session"
  else if (status === 413) kind = "too_large"
  else if (status === 429) kind = "throttled"
  return { kind, status, url, retryAfter }
}

// Whether the answer's page is the app's own: it holds the layout's toast region.
const appsOwn = (html) => html.includes("data-lc-request-toasts")

// A form's or a frame's answer from 400 to 499. A form of the page that is answered with a page is
// held back until the page is read: if it is the app's own (it holds the layout's toast region),
// Turbo gets the answer as it would have (the 422 form again); if not (public/422.html, a proxy's
// page), Turbo would replace the screen, or reload it for the assets the page lacks, so the form
// keeps what was typed and the failure is reported. A frame's answer without the frame is
// frameMissing's. An empty answer renders nothing in Turbo, so it is reported here, except a bare
// status the app chose (a 400, a 404, a 409, a 422 with Lc-Failure aside).
async function refused(event, request, fetchResponse) {
  if (request.kind === "visit" || fetchResponse.contentType?.includes("turbo-stream")) return
  const framed =
    request.kind === "frame" || request.target.closest("turbo-frame, [data-turbo-frame]")
  const submission =
    request.kind === "form" && !framed
      ? [...submissions].findLast(({ formElement }) => formElement === request.target)
      : null
  if (submission) event.preventDefault()
  const html = (await fetchResponse.responseHTML)?.trim()
  if (html) {
    if (!submission) return
    if (appsOwn(html))
      return submission.requestFailedWithResponse(submission.fetchRequest, fetchResponse)
    return failed(request, refusalOf(fetchResponse, { foreign: true }))
  }
  const detail = refusalOf(fetchResponse, { foreign: false })
  if (detail.kind !== "server" || detail.status === 408) failed(request, detail)
}

// Left to Turbo, a visit with no answer reloads the page, which shows the browser's own error and
// loses what was typed. A form's or a frame's changes nothing, so Turbo still logs it.
function errored(event) {
  if (event.target.localName === "turbo-frame") settle(event.target)
  if (!reportsRequests()) return
  const { request: fetchRequest, error } = event.detail
  const target = sender(event.target, { request: fetchRequest })
  unwatch(target)
  const request = owner(target, fetchRequest)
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

// A frame answered without the frame. Where a redirect led (a sign-in page once a session has
// ended), or what the frame's own load found instead (a 404, a 410), is a page: it is visited
// afresh, since a frame's answer may have the app's bare frame layout. A page that isn't ok loads
// in full, so it runs under its own content security policy. An answer that isn't the app's page at
// all (a proxy's, public/4xx.html), and any other answer to a form, has no page to show: the frame
// stays as it was, and the failure is reported.
function frameMissing(event) {
  if (event.defaultPrevented || !reportsRequests()) return
  const { response } = event.detail
  const asker = askers.get(response) ?? event.target
  const request = owner(asker)
  event.preventDefault()

  if (response.status === 429) {
    failed(request, refusalOf(response, { foreign: false }))
  } else if (response.status < 500 && (response.redirected || asker === event.target)) {
    if (response.ok || response.redirected) return pageFailed(event.target, asker, response)
    response
      .clone()
      .text()
      .then((html) =>
        appsOwn(html) || response.status === 404 || response.status === 410
          ? pageFailed(event.target, asker, response)
          : failed(request, refusalOf(response, { foreign: true })),
      )
  } else if (response.status < 500) {
    failed(request, refusalOf(response, { foreign: true }))
  } else {
    const retryAfter = retryAfterOf(response.headers)
    failed(request, {
      kind: response.status === 503 && retryAfter ? "unavailable" : "server",
      status: response.status,
      url: response.url,
      retryAfter,
    })
  }
}

// The page a frame's answer led to is visited, unless a listener of lc-request:failed (kind "page")
// takes it over. A form that asked is the event's form.
function pageFailed(frame, asker, response) {
  const form = asker instanceof HTMLFormElement ? asker : null
  const event = new CustomEvent("lc-request:failed", {
    bubbles: true,
    cancelable: true,
    detail: {
      kind: "page",
      status: response.status,
      url: response.url,
      retry: null,
      retryAfter: null,
      attempts: null,
      form,
    },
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

// Retry sends a request again: a throttled one, once the wait has passed; a session's is a Reload,
// and one too large to send has none.
function failed(request, detail) {
  let retry = retryFor(request)
  if (detail.kind === "session") retry = () => location.reload()
  else if (detail.kind === "too_large" || (detail.kind === "throttled" && !detail.retryAfter))
    retry = null
  reportRequestFailure(request.target, { ...detail, retry })
}

// A stream that updates the region (a flash toast in its place) replaces the template the toasts
// come from, which has to stay a child of the region: it is put back.
function keepTemplate(event) {
  const kept = [...document.querySelectorAll(BASES)].map((t) => [t, t.parentElement])
  if (kept.length === 0) return
  const render = event.detail.render
  event.detail.render = async (stream) => {
    await render(stream)
    for (const [template, region] of kept)
      if (!template.isConnected && region.isConnected) region.prepend(template)
  }
}

// --- Offline ---------------------------------------------------------------------------------
