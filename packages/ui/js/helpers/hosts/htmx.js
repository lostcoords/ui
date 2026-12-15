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
// - A swap into lc_modal_frame marks it data-lc-linked, as a Turbo frame loaded by a link has a src.
// - lc:visit: htmx:before:swap, for the same swaps. A module that wants it under a view transition
//   (view_transition) sets detail.transition, which becomes the swap's transition: the page leaves
//   and renders inside it (htmx:before:viewTransition), and arrives as it ends.
// - Requests: pending, slow, timeouts, failures with Retry and idempotency keys (hosts/htmx/requests).
// - The modules that own a form (autosubmit, dialog_openers, optimistic, unsaved) each have an htmx
//   half (hosts/htmx/<name>) that hears the form's requests (hosts/htmx/submissions) as the Turbo
//   host's halves hear its submissions.
// - Confirm: hx-confirm asks through the kit's dialog (helpers/confirm), whose description, tone
//   and phrase read the same data-turbo-confirm-* attributes. A js: confirm is htmx's own.
// - Upload progress: a request that carries a file is sent by the kit's XMLHttpRequest sender
//   (helpers/upload_progress) through ctx.fetch, which htmx 4 lets a request replace.
// - lc:toast and lc:announce arrive from the server's HX-Trigger header; helpers/core listens.
import { host } from "lostcoords/ui/helpers/host"
import "lostcoords/ui/helpers/hosts/htmx/requests"
import { carriesFile } from "lostcoords/ui/helpers/requests"

const htmx = globalThis.htmx
if (!htmx)
  throw new Error('the htmx host needs htmx on the page first: import "htmx.org" before it')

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

// The swaps that run under a view transition, whose leave and render come inside it.
const transitions = new WeakMap()

on("htmx:before:swap", ({ detail: { ctx, tasks } }) => {
  swaps.set(ctx, tasks)
  // A swap into lc_modal_frame is a link's, as a Turbo frame with a src is: a dialog that arrives in
  // it opens beside the link and leaves the address alone (helpers/modal_frame). The mark is set here,
  // not by the module's own half, which loads only once the first dialog is on the page.
  for (const { target } of tasks)
    if (targetOf({ target })?.matches?.("[data-lc-modal-frame]"))
      targetOf({ target }).setAttribute("data-lc-linked", "")
  const main = tasks.find((task) => task.type === "main")
  if (!main || targetOf(main) !== document.body) return
  host.action = ctx.request?.headers?.["HX-History-Restore-Request"]
    ? "restore"
    : ctx.replace
      ? "replace"
      : "advance"
  const leaving = {
    kind: "render",
    incoming: incomingOf(main.fragment),
    renderMethod: styleOf(main).endsWith("Morph") ? "morph" : "replace",
  }
  // A module that wants the visit swapped under a view transition says so (view_transition).
  const { transition } = host.visiting({
    url: ctx.response?.raw?.url || ctx.request.action,
    action: host.action,
    source: ctx.sourceElement,
  })
  if (transition !== undefined) main.transition = ctx.transition = transition
  if (main.transition) transitions.set(ctx, leaving)
  else host.leave(leaving)
})
// Between the two captures of a view transition, the page leaves and the new one renders.
on("htmx:before:viewTransition", ({ detail }) => {
  const leaving = transitions.get(detail.ctx)
  if (!leaving) return
  transitions.delete(detail.ctx)
  const swap = detail.task
  detail.task = async () => {
    host.leave(leaving)
    await swap()
    host.arrive({ kind: "render", renderMethod: leaving.renderMethod })
  }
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
  // The modules that have an htmx half (helpers/hosts/htmx/<name>), loaded with the module, each path
  // spelled out so a bundler splits it.
  adapters: {
    "lostcoords/ui/helpers/autosubmit": () => import("lostcoords/ui/helpers/hosts/htmx/autosubmit"),
    "lostcoords/ui/helpers/dialog_openers": () =>
      import("lostcoords/ui/helpers/hosts/htmx/dialog_openers"),
    "lostcoords/ui/helpers/lazy_frame": () => import("lostcoords/ui/helpers/hosts/htmx/lazy_frame"),
    "lostcoords/ui/helpers/modal_frame": () =>
      import("lostcoords/ui/helpers/hosts/htmx/modal_frame"),
    "lostcoords/ui/helpers/optimistic": () => import("lostcoords/ui/helpers/hosts/htmx/optimistic"),
    "lostcoords/ui/helpers/poll": () => import("lostcoords/ui/helpers/hosts/htmx/poll"),
    "lostcoords/ui/helpers/remote_dialog": () =>
      import("lostcoords/ui/helpers/hosts/htmx/remote_dialog"),
    "lostcoords/ui/helpers/stream_sync": () =>
      import("lostcoords/ui/helpers/hosts/htmx/stream_sync"),
    "lostcoords/ui/helpers/unsaved": () => import("lostcoords/ui/helpers/hosts/htmx/unsaved"),
  },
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
