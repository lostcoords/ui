// htmx's half of poll: a polled lazy frame reloads with its own hx-get, and htmx's events say how
// the reload went. The answer is swapped in as it is: a redirect to a page without the frame is
// Turbo's to follow (helpers/hosts/turbo/poll).

import { failedAnswer, reloaded, requested, useHost } from "lostcoords/ui/helpers/poll"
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
// Each request settles once, whichever way it ends (settled twice does nothing).
on("htmx:finally:request", ({ detail: { ctx } }) => {
  const frame = ctx.sourceElement
  const { response } = ctx
  if (response && response.status < 400 && ctx.status === "swapped") reloaded(frame)
  else failedAnswer(frame, response ? retryAfterOf(response.headers) : undefined)
})
