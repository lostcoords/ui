// Turbo's half of poll: a polled turbo-frame reloads with frame.reload() (a frame without src loads
// the page it is on, and takes its own frame from it), and Turbo's events say how the reload went.

import { failedAnswer, missing, reloaded, requested, useHost } from "lostcoords/ui/helpers/poll"
import { retryAfterOf } from "lostcoords/ui/helpers/requests"

const on = (type, handler) => document.addEventListener(type, handler)

useHost({
  reload(frame) {
    if (frame.src) frame.reload()
    else frame.src = location.href
  },
  busy: (frame) => frame.hasAttribute("busy"),
})

// Each request settles once: a failed answer or no answer at all, an answer without the frame,
// or the frame rendered. A successful answer can still lack the frame, so it settles on render.
on("turbo:before-fetch-request", ({ target, detail }) =>
  requested(target, abortable(detail.fetchOptions)),
)
on("turbo:before-fetch-response", ({ target, detail }) => {
  if (!detail.fetchResponse.succeeded)
    failedAnswer(target, retryAfterOf(detail.fetchResponse.response.headers))
})
on("turbo:fetch-request-error", ({ target }) => failedAnswer(target))
on("turbo:frame-load", ({ target }) => reloaded(target))
on("turbo:frame-missing", (event) => {
  const { response, visit } = event.detail
  if (missing(event.target, response, visit)) event.preventDefault()
})

// Lets the reload be aborted from here as well as by whoever started it; returns the abort.
function abortable(fetchOptions) {
  const controller = new AbortController()
  const original = fetchOptions.signal
  if (original?.aborted) controller.abort()
  else original?.addEventListener("abort", () => controller.abort(), { once: true })
  fetchOptions.signal = controller.signal
  return () => controller.abort()
}
