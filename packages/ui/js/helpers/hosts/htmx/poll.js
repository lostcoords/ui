// htmx's half of poll: a polled lazy frame reloads with its own hx-get, and htmx's events say how
// the reload went. The answer is swapped in as it is, except one the server redirected: the frame's
// answer is only its content, so a redirect is a page that is not the frame (a sign-in, the record
// it showed is done), and the page goes there, as with Turbo's frame-missing.

import { host } from "lostcoords/ui/helpers/host"
import { failedAnswer, missing, reloaded, requested, useHost } from "lostcoords/ui/helpers/poll"
import { retryAfterOf } from "lostcoords/ui/helpers/requests"

const htmx = globalThis.htmx
const on = (type, handler) => document.addEventListener(type, handler)

useHost({
  reload: (frame) =>
    htmx.ajax("GET", frame.getAttribute("hx-get"), { source: frame }).catch(() => {}),
  busy: (frame) => frame.hasAttribute("data-lc-pending"),
})

on("htmx:before:request", ({ detail: { ctx } }) =>
  requested(ctx.sourceElement, () => ctx.request.abort?.("poll")),
)
on("htmx:before:swap", ({ detail: { ctx, tasks } }) => {
  const response = ctx.response?.raw
  if (
    !response?.redirected ||
    !response.ok ||
    !missing(ctx.sourceElement, response, ({ url }) => host.visit(url))
  )
    return
  tasks.length = 0
})
// Each request settles once, whichever way it ends (settled twice does nothing).
on("htmx:finally:request", ({ detail: { ctx } }) => {
  const frame = ctx.sourceElement
  const { response } = ctx
  if (response && response.status < 400 && ctx.status === "swapped") reloaded(frame)
  else failedAnswer(frame, response ? retryAfterOf(response.headers) : undefined)
})
