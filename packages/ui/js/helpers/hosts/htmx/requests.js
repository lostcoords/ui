// htmx's half of requests; the core is helpers/requests, and the Turbo host's is hosts/turbo/requests.
// The kit's half of every htmx request, through listeners on the document, from htmx 4.0.2's events:
//
// - Pending: data-lc-pending on the element that sent a request, from htmx:before:request to
//   htmx:finally:request, which comes after a success, a failure and an abort alike. A request still
//   pending after 10 s carries data-lc-slow, and after 40 s the kit cancels it and reports kind
//   "timeout" with Retry. data-lc-timeout="90s" on the element, or what holds it, sets that limit and
//   "none" removes it; a form that sends a file has none unless it says so. A timeout the app set in
//   htmx's own config is left to htmx, which reports the same kind.
// - Failures: the request toast of lc_toast_region(requests: true), for an answer of 400 or over or
//   for none (the network, a timeout). htmx swaps a 4xx or 5xx answer into the page unless
//   config.noSwap or hx-status says otherwise, so the toast shows only when nothing was swapped: a
//   form that answers 422 with its errors is not toasted too. A 5xx is never swapped while the
//   layout has the region (an element's hx-status, or the server's HX-Reswap, can say otherwise). The toast has Retry, which sends the
//   request again through htmx.ajax, and a request whose element has left the page has none. The kinds
//   are the Turbo host's: "server", "network", "timeout", "session" (a 401, a 403, or Lc-Failure:
//   session), "too_large", "throttled" and "unavailable" (with Retry-After).
// - Idempotency: a form's request by any method but GET carries an Idempotency-Key header, the same
//   key for the form's next request while the last one had no answer or a 5xx and nothing in the form
//   changed, so a server that honours the key saves once. data-lc-idempotency="false" sends none. A
//   409 that says Lc-Failure: processing is sent once more, after Retry-After or 1 s, under the same
//   key: the only write the kit sends again by itself.
import {
  carriesFile,
  durationOf,
  finishRetry,
  idempotencyKeyFor,
  receipts,
  reportRequestFailure,
  reportsRequests,
  restorers,
  retryAfterOf,
  retryTargets,
} from "lostcoords/ui/helpers/requests"

const PENDING = "data-lc-pending"
const SLOW_ATTRIBUTE = "data-lc-slow"
const LEAST_WAIT = 1
// Safari ends a page's requests as it leaves, and reports each as a network failure: the wait lets
// the page go first, taking the timer with it.
const NETWORK_GRACE = 300
// Nielsen's limit for keeping a person's attention.
const SLOW = 10_000
// Above kamal-proxy's 30 s target timeout, so a proxy's own 504 comes first.
const TIMEOUT = 40_000

// The requests whose failure the kit has told the person of (or will, after its wait), so a module
// that owns the form (helpers/optimistic) doesn't say it twice.
export const toasted = new WeakSet()

const on = (type, handler) => document.addEventListener(type, handler)

// The requests in flight, so one that is dropped before it starts never takes a mark off.
const flying = new WeakSet()
const counts = new WeakMap()
const timers = new WeakMap()
const forms = new WeakMap()
// Per form, the requests that write in flight.
const writes = new WeakMap()
// The forms whose 409 "still processing" has been sent once more.
const reprocessed = new WeakSet()

on("htmx:before:request", ({ detail: { ctx } }) => {
  const element = ctx.sourceElement
  if (!element?.setAttribute || flying.has(ctx)) return
  flying.add(ctx)
  counts.set(element, (counts.get(element) ?? 0) + 1)
  element.setAttribute(PENDING, "")
  const form = ctx.request.form
  if (form instanceof HTMLFormElement) {
    forms.set(form, (forms.get(form) ?? 0) + 1)
    if (ctx.request.method !== "GET") writes.set(form, (writes.get(form) ?? 0) + 1)
    sign(form, ctx)
  }
  watch(ctx, element)
})

// Save once: a form whose write is in flight doesn't send a second, which would wait for the first
// and write again. (Turbo disables the button that sent it.) A GET form, a filter, sends at once.
document.addEventListener(
  "submit",
  (event) => {
    if (!writes.get(event.target)) return
    event.preventDefault()
    event.stopImmediatePropagation()
  },
  { capture: true },
)

// The form's key on a request that writes: the key its last unanswered one went under while the
// body is the same, or a new one.
function sign(form, ctx) {
  const { method, headers, body } = ctx.request
  if (method === "GET" || form.dataset.lcIdempotency === "false") return
  headers["Idempotency-Key"] = idempotencyKeyFor(form, body)
}

// The limit in milliseconds: data-lc-timeout on the element or what holds it, "none" for no limit;
// else none for a request with a file, or 40 s.
function limitOf(element, body) {
  const value = element.closest("[data-lc-timeout]")?.getAttribute("data-lc-timeout")?.trim()
  if (value === "none") return 0
  return durationOf(value) || (carriesFile(body) ? 0 : TIMEOUT)
}

// Marks the request slow after 10 s, and ends it after its limit, by htmx's own abort, with the
// reason "timeout" that htmx reports too. Without the layout's region there is nobody to tell, so
// the request is left to wait as htmx has it.
function watch(ctx, element) {
  const record = { slow: setTimeout(() => element.setAttribute(SLOW_ATTRIBUTE, ""), SLOW) }
  timers.set(ctx, record)
  const explicit = element.closest("[data-lc-timeout]")
  if (!reportsRequests() || (ctx.requestTimeout && !explicit)) return
  const limit = limitOf(element, ctx.request.body)
  if (!limit) return
  clearTimeout(ctx.requestTimeout)
  record.timeout = setTimeout(() => ctx.request?.abort?.("timeout"), limit)
}

// --- Failures -----------------------------------------------------------------------------------

const failures = new WeakMap()

on("htmx:response:error", ({ detail: { ctx } }) => {
  failures.set(ctx, answered(ctx.response))
  keepScreen(ctx)
})

// A 5xx is the server failing, not a page the app chose to show: when the layout has the region to
// say so, the screen stays as it was, as Turbo's does. htmx would swap the error page in. An
// answer of 400 to 499 is the app's (a 422 form) and is swapped. The server's own HX-Reswap, and
// the element's hx-status, decide otherwise (htmx reads hx-status after this).
function keepScreen({ response, hx }) {
  if (response.status < 500 || !reportsRequests() || hx?.reswap) return
  hx.reswap = "none"
}
on("htmx:error", ({ detail: { ctx, error } }) => {
  const kind = ctx && refused(error, ctx)
  if (kind) failures.set(ctx, { kind })
})

function answered({ status, headers }) {
  const wait = retryAfterOf(headers)
  const kind =
    status === 413
      ? "too_large"
      : status === 401 || status === 403 || headers.get("Lc-Failure") === "session"
        ? "session"
        : status === 429
          ? "throttled"
          : status === 503 && wait
            ? "unavailable"
            : "server"
  return { kind, status, retryAfter: wait }
}

// No answer: the network (fetch rejects with a TypeError) or a timeout (the request was aborted for
// that reason, which fetch rejects with). Any other error is a script's, which htmx logs.
function refused(error, ctx) {
  if (ctx.request?.signal?.reason === "timeout") return "timeout"
  return error instanceof TypeError ? "network" : null
}

// The 409 for a key whose first request is still running: not shown, and the form is sent once more
// under the same key. A second such answer is a failure like any other.
on("htmx:after:request", (event) => {
  const { ctx } = event.detail
  const form = ctx.request.form
  const { status, headers } = ctx.response
  if (status !== 409 || headers.get("Lc-Failure") !== "processing") return
  if (!(form instanceof HTMLFormElement) || !reportsRequests()) return
  event.preventDefault()
  if (reprocessed.has(form)) {
    reprocessed.delete(form)
    return report(ctx, { kind: "server", status })
  }
  reprocessed.add(form)
  setTimeout(() => resend(ctx)?.(), (retryAfterOf(headers) ?? LEAST_WAIT) * 1000)
})

// Sends the request again as it was asked for (the element's own values, its submitter), or null
// when its element has left the page: in its place is something the person has moved on to.
function resend(ctx) {
  const { sourceElement: source } = ctx
  const { form, method, action, submitter } = ctx.request
  const owner = form ?? source
  if (!owner?.isConnected) return null
  const retry = () => {
    if (!owner.isConnected) return
    const restore = form && restorers.get(form)
    if (restore && !forms.get(form)) {
      restorers.delete(form)
      restore()
    }
    globalThis.htmx.ajax(method, action, { source, event: { submitter } })
  }
  retryTargets.set(retry, owner)
  return retry
}

// Retry sends the request again: a throttled one, once the wait has passed; a session's is a
// Reload, and one too large to send has none.
function report(ctx, failure) {
  let retry = resend(ctx)
  if (failure.kind === "session") retry = () => location.reload()
  else if (failure.kind === "too_large" || (failure.kind === "throttled" && !failure.retryAfter))
    retry = null
  const shown = reportRequestFailure(ctx.request.form ?? ctx.sourceElement, {
    ...failure,
    url: ctx.request?.action,
    retry,
  })
  if (shown) toasted.add(ctx)
}

on("htmx:finally:request", ({ detail: { ctx } }) => {
  const form = ctx.request?.form
  if (settle(ctx) && form instanceof HTMLFormElement) {
    forms.set(form, forms.get(form) - 1)
    if (ctx.request.method !== "GET") writes.set(form, writes.get(form) - 1)
  }
  if (ctx.response && form instanceof HTMLFormElement) {
    const { status, headers } = ctx.response
    const processing = status === 409 && headers.get("Lc-Failure") === "processing"
    if (status < 500 && !processing) receipts.delete(form)
    if (!processing) reprocessed.delete(form)
  }
  const failure = failures.get(ctx)
  if (!failure || (ctx.status === "swapped" && ctx.swap !== "none")) {
    if (!reprocessed.has(form)) finishRetry(form ?? ctx.sourceElement)
    return
  }
  if (failure.kind !== "network") return report(ctx, failure)
  if (reportsRequests()) toasted.add(ctx)
  setTimeout(() => {
    if (document.visibilityState !== "hidden") report(ctx, failure)
  }, NETWORK_GRACE)
})

// Takes the marks off; returns whether the request had started.
function settle(ctx) {
  const record = timers.get(ctx)
  const element = ctx.sourceElement
  if (record) {
    clearTimeout(record.slow)
    clearTimeout(record.timeout)
    timers.delete(ctx)
  }
  if (!flying.delete(ctx)) return false
  const count = (counts.get(element) ?? 1) - 1
  counts.set(element, count)
  if (count <= 0) {
    element.removeAttribute(PENDING)
    element.removeAttribute(SLOW_ATTRIBUTE)
  }
  return true
}
