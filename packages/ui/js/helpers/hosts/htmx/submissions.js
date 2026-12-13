// A form's request as the modules that own a form see it, the way the Turbo host reports a form
// submission (turbo:submit-start and turbo:submit-end): each half of a module (autosubmit, optimistic,
// unsaved, dialog_openers) asks to hear of them with onSubmission and reads a submission,
// { form, submitter, safe, ctx }, which is the same object at the start and at the end. A request is
// a form's when htmx carries one with it: the form that asked, or the one around the element that did.
// The end adds { success, status, error, serverError, processing, reported }; success is undefined for
// a request that was cancelled (replaced by another, or by a leave), which has no answer to speak of.
import { toasted } from "lostcoords/ui/helpers/hosts/htmx/requests"

const handlers = []
const submissions = new WeakMap()
const errors = new WeakMap()
let listening = false

const on = (type, handler) => document.addEventListener(type, handler)

export function onSubmission(handler) {
  handlers.push(handler)
  if (listening) return
  listening = true

  on("htmx:before:request", ({ detail: { ctx } }) => {
    const form = ctx.request?.form
    if (!(form instanceof HTMLFormElement) || submissions.has(ctx)) return
    const submission = {
      form,
      submitter: ctx.request.submitter ?? null,
      safe: ctx.request.method === "GET",
      ctx,
    }
    submissions.set(ctx, submission)
    for (const { start } of handlers) start?.(submission)
  })
  on("htmx:error", ({ detail: { ctx, error } }) => ctx && errors.set(ctx, error))
  on("htmx:finally:request", ({ detail: { ctx } }) => {
    const submission = submissions.get(ctx)
    if (!submission) return
    submissions.delete(ctx)
    const status = ctx.response?.status ?? null
    const error = errors.get(ctx) ?? null
    const cancelled = !ctx.response && ctx.request.signal?.aborted && !error
    const processing = status === 409 && ctx.response.headers.get("Lc-Failure") === "processing"
    const ended = Object.assign(submission, {
      status,
      error,
      serverError: status >= 500,
      processing,
      success: cancelled ? undefined : Boolean(ctx.response) && status < 400 && !error,
      // A toast of the kit's own shows already, with Retry, and the kit sends a 409 that says it is
      // still processing again.
      reported: toasted.has(ctx) || processing,
    })
    for (const { end } of handlers) end?.(ended)
  })
}
