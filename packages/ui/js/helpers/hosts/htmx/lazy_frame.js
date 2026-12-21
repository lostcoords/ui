// htmx's half of lazy_frame. The markup is htmx's own: a lazy frame is an element with hx-get that
// loads when it is revealed (hx-trigger="revealed"), and an infinite list's next page is a loader
// with the same, whose answer's items go on the list (hx-select, hx-swap="beforeend") and whose
// link is replaced by the next page's (hx-select-oob). The page works with only htmx; this half adds
// what the kit gives a Turbo frame: aria-busy and complete, the failure message with its retry, a
// retry by itself, the status region, the page count, focus and lc-infinite-scroll:load.
//
// An answer of 400 or more is never swapped into a lazy frame or a list, and a 204 ends the list.
import {
  clearFailure,
  end,
  fail,
  failed,
  failNextOf,
  LAZY,
  landed,
  loaded,
  NEXT,
  ROOT,
  takePress,
  useHost,
} from "lostcoords/ui/helpers/lazy_frame"

const htmx = globalThis.htmx

const on = (type, handler) => document.addEventListener(type, handler)
const load = (element) =>
  htmx.ajax("GET", element.getAttribute("hx-get"), { source: element }).catch(() => {})
// A lazy frame, or the loader of a list's next page.
const tracked = (element) =>
  Boolean(element?.matches?.(LAZY) || (element?.matches?.(NEXT) && element.closest(ROOT)))

useHost({
  reload: load,
  press: load,
  busy: (element) => element.hasAttribute("data-lc-pending"),
})

on("htmx:before:request", ({ detail: { ctx } }) => {
  const element = ctx.sourceElement
  if (!tracked(element)) return
  clearFailure(element)
  element.setAttribute("aria-busy", "true")
})

// The answer is not content: a failed one, or the end of the list.
on("htmx:response:error", ({ detail: { ctx } }) => {
  const element = ctx.sourceElement
  if (!tracked(element)) return
  ctx.hx ??= {}
  ctx.hx.reswap = "none"
  failed(
    element,
    element.matches(LAZY) ? fail : failNextOf,
    ctx.response.status >= 500,
    ctx.response.headers,
  )
})
on("htmx:after:request", ({ detail: { ctx } }) => {
  const loader = ctx.sourceElement
  const root = loader?.matches?.(NEXT) && loader.closest(ROOT)
  if (root && ctx.response.status === 204) end(root, loader)
})
// No answer: the network. A timeout is the kit's, which reports it (lc-request:failed).
on("htmx:error", ({ detail: { ctx, error } }) => {
  const element = ctx?.sourceElement
  if (tracked(element) && error instanceof TypeError)
    failed(element, element.matches(LAZY) ? fail : failNextOf, true)
})
on("htmx:finally:request", ({ detail: { ctx } }) => {
  if (tracked(ctx.sourceElement)) ctx.sourceElement.removeAttribute("aria-busy")
})

// What each list page was going to add, from htmx:before:swap to htmx:after:swap.
const pages = new WeakMap()

on("htmx:before:swap", ({ detail: { ctx, tasks } }) => {
  const loader = ctx.sourceElement
  const root = loader?.matches?.(NEXT) && loader.closest(ROOT)
  const main = tasks.find((task) => task.type === "main")
  if (!root || !main || ctx.swap === "none") return
  pages.set(ctx, {
    root,
    loader,
    added: [...main.fragment.children],
    focused: loader.contains(document.activeElement),
    press: takePress(loader),
  })
})

on("htmx:after:swap", ({ detail: { ctx } }) => {
  const page = pages.get(ctx)
  if (page) {
    pages.delete(ctx)
    const { root, loader } = page
    // The loader the answer brought, if the list goes on.
    const next = root.querySelector(`:scope > ${NEXT}`)
    landed(root, loader, { ...page, following: next === loader ? null : next })
    return
  }
  const frame = ctx.sourceElement
  if (frame?.matches?.(LAZY) && ctx.swap !== "none") {
    frame.setAttribute("complete", "")
    loaded(frame)
  }
})
