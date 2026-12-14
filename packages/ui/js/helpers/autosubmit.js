import { requestAutosubmit } from "lostcoords/ui/helpers/auto_submission"
import { composing } from "lostcoords/ui/helpers/composing"
import { arrivedBy } from "lostcoords/ui/helpers/features"
import { host } from "lostcoords/ui/helpers/host"

// Every form marked data-lc-autosubmit, now and later, through listeners on the document: it
// submits itself as a field changes, with requestSubmit, so Turbo sends it and its failures reach
// the request toasts. Typing waits data-lc-autosubmit-delay milliseconds (300 by default) after the
// last key; a choice (a checkbox, a radio, a select) goes at once. A field outside the form that
// names it with form= counts, and so does a change event a script dispatches from a field of the
// form, such as the hidden input a custom control writes. `import "lostcoords/ui"` loads this and
// calls delegateAutosubmit; calling it again does nothing.
//
// data-lc-autosubmit="change" sends a text field only when the browser says it changed (it lost
// focus, or Enter), never while the person types, so a required field isn't saved half-typed or
// blank. data-lc-autosubmit="connect" sends the form once as it arrives, as an action the server
// filled in to resume after signing in; not on a page brought back by Back, Forward or Turbo's
// restoration, nor on Turbo's preview of a cached page.
//
// One request at a time: a change made while a form's POST is in flight waits for its answer and
// is sent after it, so answers can't arrive out of order. A GET form (a filter) sends at once and
// Turbo drops the answer it replaces. A form whose fields hold what was last sent isn't sent again;
// a send that failed doesn't count, so the same change made again after it goes.
//
// A save often ends in a refresh that morphs the page while the person is still typing. A morph
// leaves alone the focused field of such a form and every field changed since the last send.

const ROOT = "data-lc-autosubmit"
const ON_CONNECT = `form[${ROOT}="connect"]`
const DELAY = 300
const TYPED =
  "textarea, input:not([type]), input:is([type=text], [type=search], [type=email], [type=url], [type=tel], [type=password], [type=number], [type=range])"

let delegated = false
// Per form: the pending send, the fields as last sent, and whether a change waits for the answer.
const timers = new WeakMap()
const sentFields = new WeakMap()
const waiting = new WeakSet()
// Edits are counted, so a field knows whether it changed after its form last sent.
let edits = 0
const editedAt = new WeakMap()
const sentAt = new WeakMap()
// Per form, its last submission; per submission, what the form had last sent before it.
const latest = new WeakMap()
const unconfirmed = new WeakMap()

export function delegateAutosubmit() {
  if (delegated) return
  delegated = true

  host.keepIf(keepsEdit)
  document.addEventListener("input", changed)
  document.addEventListener("change", changed)
  // A key typed through an input method (Japanese, Chinese) is final only when composition ends.
  document.addEventListener("compositionend", changed)
  document.addEventListener("keydown", entered)
  document.addEventListener("lc:arrive", ({ detail: { kind, target } }) => {
    if (kind === "load" || kind === "restore") submitArrived(document, !returning())
    else if (kind === "frame") submitArrived(target, true)
    else if (kind === "stream") submitArrived(document, true)
  })
  submitArrived(document, !returning())
}

// A submission started or ended, as the host reports it (hosts/turbo/autosubmit): the form's
// fields as sent, and what a submission that wasn't saved gives back.
export function submitStarted(form, submission) {
  if (!form.hasAttribute(ROOT)) return
  clearTimeout(timers.get(form))
  waiting.delete(form)
  unconfirmed.set(submission, { fields: sentFields.get(form), at: sentAt.get(form) })
  latest.set(form, submission)
  sentFields.set(form, fields(form))
  sentAt.set(form, edits)
}

export function submitEnded(form, submission, success) {
  forgetUnsaved(form, submission, success)
  if (waiting.has(form)) schedule(form, 0)
}

function changed(event) {
  if (event.isComposing) return
  const control = event.target
  const form = control.form
  if (!form?.hasAttribute(ROOT)) return

  editedAt.set(control, ++edits)
  // The committed tags announce themselves through their hidden fields.
  if (control.dataset.slot === "tag-input-field") return
  const mode = form.getAttribute(ROOT)
  const typed = control.matches(TYPED) && event.type !== "change"
  if (mode === "connect" || (mode === "change" && typed)) return
  schedule(form, typed ? Number(form.getAttribute(`${ROOT}-delay`) || DELAY) : 0)
}

// Enter in a text field of a data-lc-autosubmit="change" form sends it, whether or not the form
// would submit itself (a form of several fields without a submit button doesn't). An IME's Enter
// confirms its text; Safari sends it with keyCode 229.
function entered(event) {
  if (event.key !== "Enter" || event.defaultPrevented || composing(event)) return
  const field = event.target
  if (!(field instanceof HTMLInputElement) || !field.matches(TYPED)) return
  if (field.dataset.slot === "tag-input-field" || field.form?.getAttribute(ROOT) !== "change")
    return
  event.preventDefault()
  schedule(field.form, 0)
}

// Pages brought back from history show what was already sent.
const returning = () => ["back_forward", "restore"].includes(arrivedBy())
const arrived = new WeakSet()

function submitArrived(root, send) {
  if (document.documentElement.hasAttribute("data-turbo-preview")) return
  for (const form of root.querySelectorAll(ON_CONNECT)) {
    if (arrived.has(form)) continue
    arrived.add(form)
    if (send) requestAutosubmit(form)
  }
}

function schedule(form, delay) {
  clearTimeout(timers.get(form))
  timers.set(
    form,
    setTimeout(() => send(form), delay),
  )
}

function send(form) {
  if (!form.isConnected || !form.hasAttribute(ROOT)) return
  if (form.getAttribute("aria-busy") === "true" && !isGet(form)) return waiting.add(form)
  const sent = sentFields.get(form)
  if (sent) {
    const current = fields(form)
    if (current.length === sent.length && current.every((value, i) => value === sent[i])) return
  }
  requestAutosubmit(form)
}

// A submission that wasn't saved (an error, no answer, or one Turbo dropped) didn't send its
// fields: the form goes back to what it had sent before, so the same change made again, such as
// the choice an optimistic form put back, is sent, and a morph keeps the edits it carried.
function forgetUnsaved(form, submission, success) {
  const before = unconfirmed.get(submission)
  unconfirmed.delete(submission)
  if (success || !before || latest.get(form) !== submission) return
  if (before.fields === undefined) sentFields.delete(form)
  else sentFields.set(form, before.fields)
  sentAt.set(form, before.at ?? 0)
}

function isGet(form) {
  return (form.getAttribute("method") || "get").toLowerCase() === "get"
}

// FormData keeps the selected File object until the selection changes, even when the next
// file has the same name and size. An empty picker creates a fresh placeholder each time.
function fields(form) {
  return [...new FormData(form)].flatMap(([name, value]) => [
    name,
    value instanceof File && !value.name ? null : value,
  ])
}

// A morph leaves alone the focused field of a form that autosubmits, and each field changed since
// the form last sent.
function keepsEdit(element, attributeName) {
  if (attributeName !== "value" && attributeName !== "checked" && attributeName !== "selected")
    return false
  const field =
    element instanceof HTMLOptionElement ? element.parentElement?.closest("select") : element
  const form = field?.form
  if (!form?.hasAttribute(ROOT)) return false

  const unsent = (editedAt.get(field) ?? 0) > (sentAt.get(form) ?? 0)
  return field === document.activeElement || unsent
}
