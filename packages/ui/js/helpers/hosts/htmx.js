// htmx 4's events as the host interface's signals (helpers/host.js), and the kit's request features
// on htmx's own primitives: pending state, the failure toast, the confirm dialog and upload
// progress. htmx comes from the page (window.htmx, which `import "htmx.org"` sets), so load it first.
// An app that sets htmx.config.extensions lists `lc` there, which is how the morph hooks below reach
// htmx. The event names are htmx 4.0.2's.
//
// - lc:leave: htmx:before:swap, for a swap whose main target is document.body (a boosted link, a
//   visit), and htmx:before:history:restore (Back, which htmx 4 answers by fetching the page again:
//   its core keeps no snapshot, so nothing is tidied before a cache). Both can come for one page.
// - lc:arrive: htmx:after:swap, once for each place it swapped into: "load" for the page, "morph"
//   for a morph, "stream" for an out-of-band swap (a toast by hx-swap-oob) and "frame" for the rest.
// - host.keep: the extension's htmx_before_morph_attr, which returns false for a kept attribute, and
//   htmx_before_morph_node, which lets a watched element (host.watch) hold its own morph.
// - host.visit: htmx.ajax into the body, pushing (or replacing) the address.
// - Pending: data-lc-pending on the element that sent a request, from htmx:before:request to
//   htmx:finally:request, which comes after a success, a failure and an abort alike.
// - Failures: the request toast of lc_toast_region(requests: true), for an answer of 400 or over or
//   for none (the network, a timeout). htmx swaps a 4xx or 5xx answer into the page unless
//   config.noSwap or hx-status says otherwise, so the toast shows only when nothing was swapped: a
//   form that answers 422 with its errors is not toasted too. Retry and idempotency are Turbo's.
// - Confirm: hx-confirm asks through the kit's dialog (helpers/confirm), whose description, tone
//   and phrase read the same data-turbo-confirm-* attributes. A js: confirm is htmx's own.
// - Upload progress: a request that carries a file is sent by the kit's XMLHttpRequest sender
//   (helpers/upload_progress) through ctx.fetch, which htmx 4 lets a request replace.
// - lc:toast and lc:announce arrive from the server's HX-Trigger header; helpers/core listens.
import { host } from "lostcoords/ui/helpers/host"
import { carriesFile, reportRequestFailure, retryAfterOf } from "lostcoords/ui/helpers/requests"

const htmx = globalThis.htmx
if (!htmx)
  throw new Error('the htmx host needs htmx on the page first: import "htmx.org" before it')

const PENDING = "data-lc-pending"
// Safari ends a page's requests as it leaves, and reports each as a network failure: the wait lets
// the page go first, taking the timer with it.
const NETWORK_GRACE = 300

const on = (type, handler) => document.addEventListener(type, handler)

// --- Leave and arrive ---------------------------------------------------------------------------

// What each response was going to swap, from htmx:before:swap to htmx:after:swap.
const swaps = new WeakMap()

const styleOf = ({ swapSpec }) =>
  (swapSpec?.style ?? String(swapSpec ?? "").split(/[\s:]/)[0]) || ""
const targetOf = ({ target }) =>
  typeof target === "string" ? document.querySelector(target) : target
// The new content as an element a leave listener can read and write, as Turbo's newBody is.
const incomingOf = (fragment) =>
  fragment?.firstElementChild?.tagName === "BODY" ? fragment.firstElementChild : fragment

on("htmx:before:swap", ({ detail: { ctx, tasks } }) => {
  swaps.set(ctx, tasks)
  const main = tasks.find((task) => task.type === "main")
  if (!main || targetOf(main) !== document.body) return
  host.action = ctx.request?.headers?.["HX-History-Restore-Request"]
    ? "restore"
    : ctx.replace
      ? "replace"
      : "advance"
  host.leave({
    kind: "render",
    incoming: incomingOf(main.fragment),
    renderMethod: styleOf(main).endsWith("Morph") ? "morph" : "replace",
  })
})
on("htmx:before:history:restore", () => {
  host.action = "restore"
  host.leave({ kind: "render" })
})

on("htmx:after:swap", ({ detail: { ctx } }) => {
  for (const task of swaps.get(ctx) ?? []) {
    const target = targetOf(task)
    if (!target?.isConnected) continue
    const morph = styleOf(task).endsWith("Morph")
    if (target === document.body) host.arrive({ kind: morph ? "morph" : "load" })
    else host.arrive({ target, kind: morph ? "morph" : task.type === "main" ? "frame" : "stream" })
  }
  swaps.delete(ctx)
})

const registered = htmx.registerExtension("lc", {
  htmx_before_morph_attr: (element, { attrName }) =>
    host.kept(element, attrName) ? false : undefined,
  htmx_before_morph_node: (element, { newNode }) =>
    element.nodeType === Node.ELEMENT_NODE &&
    host.watching(element) &&
    !host.leave({ target: element, kind: "morph", incoming: newNode })
      ? false
      : undefined,
})
if (registered === false && !htmx.config.extensions?.includes("lc"))
  console.warn(
    "lostcoords/ui: htmx.config.extensions leaves out lc, so a morph won't keep what the kit keeps",
  )

host.use({
  morph: (element, counterpart) =>
    htmx.swap({ text: counterpart.outerHTML, target: element, swap: "outerMorph" }),
  visit: (url, { action } = {}) =>
    htmx
      .ajax("GET", url, {
        target: "body",
        swap: "innerHTML",
        [action === "replace" ? "replace" : "push"]: "true",
      })
      .catch(() => location.assign(url)),
})

// --- Pending ------------------------------------------------------------------------------------

// The requests in flight, so one that is dropped before it starts never takes a mark off.
const flying = new WeakSet()
const counts = new WeakMap()

on("htmx:before:request", ({ detail: { ctx } }) => {
  const element = ctx.sourceElement
  if (!element?.setAttribute || flying.has(ctx)) return
  flying.add(ctx)
  counts.set(element, (counts.get(element) ?? 0) + 1)
  element.setAttribute(PENDING, "")
})

// --- Failures -----------------------------------------------------------------------------------

const failures = new WeakMap()

on("htmx:response:error", ({ detail: { ctx } }) => failures.set(ctx, answered(ctx.response)))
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

// No answer: the network (fetch rejects with a TypeError) or htmx's timeout. Any other error is a
// script's, which htmx logs.
function refused(error, ctx) {
  if (error?.name === "AbortError")
    return ctx.request?.signal?.reason === "timeout" ? "timeout" : null
  return error instanceof TypeError ? "network" : null
}

on("htmx:finally:request", ({ detail: { ctx } }) => {
  if (flying.delete(ctx)) {
    const element = ctx.sourceElement
    const count = (counts.get(element) ?? 1) - 1
    counts.set(element, count)
    if (count <= 0) element.removeAttribute(PENDING)
  }
  const failure = failures.get(ctx)
  if (!failure || (ctx.status === "swapped" && ctx.swap !== "none")) return
  const report = () =>
    reportRequestFailure(ctx.sourceElement, { ...failure, url: ctx.request?.action })
  if (failure.kind === "network") setTimeout(report, NETWORK_GRACE)
  else report()
})

// --- Confirm ------------------------------------------------------------------------------------

on("htmx:confirm", (event) => {
  const { ctx, issueRequest, dropRequest } = event.detail
  if (/^(?:js|javascript):/.test(ctx.confirm)) return
  event.preventDefault()
  import("lostcoords/ui/helpers/confirm")
    .then(({ confirm }) => confirm(ctx.confirm, ctx.sourceElement, ctx.request?.submitter))
    .then((accepted) => (accepted ? issueRequest() : dropRequest()), dropRequest)
})

// --- Upload progress ----------------------------------------------------------------------------

on("htmx:config:request", ({ detail: { ctx } }) => {
  const { form, body } = ctx.request
  if (ctx.fetch || !(form instanceof HTMLFormElement) || !carriesFile(body)) return
  ctx.fetch = (url, init) =>
    import("lostcoords/ui/helpers/upload_progress").then(({ sendUpload }) =>
      sendUpload(form, url, init, new Headers(init.headers)),
    )
})
