// Every form marked data-lc-autosubmit, now and later, through listeners on the document: it
// submits itself as a field changes, with requestSubmit, so Turbo sends it and its failures reach
// the request toasts. Typing waits data-lc-autosubmit-delay milliseconds (300 by default) after the
// last key; a choice (a checkbox, a radio, a select) goes at once. A field outside the form that
// names it with form= counts. `import "lostcoords/ui"` loads this and calls delegateAutosubmit;
// calling it again does nothing.
//
// One request at a time: a change made while a form's POST is in flight waits for its answer and
// is sent after it, so answers can't arrive out of order. A GET form (a filter) sends at once and
// Turbo drops the answer it replaces. A form whose fields hold what was last sent isn't sent again.
//
// A save often ends in a refresh that morphs the page while the person is still typing. A morph
// leaves alone the focused field of such a form and every field changed since the last send.

const ROOT = "data-lc-autosubmit"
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

export function delegateAutosubmit() {
  if (delegated) return
  delegated = true

  document.addEventListener("input", changed)
  document.addEventListener("change", changed)
  // A key typed through an input method (Japanese, Chinese) is final only when composition ends.
  document.addEventListener("compositionend", changed)
  document.addEventListener("turbo:submit-start", ({ detail: { formSubmission } }) => {
    const form = formSubmission.formElement
    if (!form.hasAttribute(ROOT)) return
    clearTimeout(timers.get(form))
    waiting.delete(form)
    sentFields.set(form, fields(form))
    sentAt.set(form, edits)
  })
  document.addEventListener("turbo:submit-end", ({ detail: { formSubmission } }) => {
    const form = formSubmission.formElement
    if (waiting.has(form)) schedule(form, 0)
  })
  document.addEventListener("turbo:before-morph-attribute", keepEdits)
}

function changed(event) {
  if (event.isComposing) return
  const control = event.target
  const form = control.form
  if (!form?.hasAttribute(ROOT)) return

  editedAt.set(control, ++edits)
  const typed = control.matches(TYPED) && event.type !== "change"
  schedule(form, typed ? Number(form.getAttribute(`${ROOT}-delay`) || DELAY) : 0)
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
  if (fields(form) === sentFields.get(form)) return
  form.requestSubmit()
}

function isGet(form) {
  return (form.getAttribute("method") || "get").toLowerCase() === "get"
}

function fields(form) {
  const entries = [...new FormData(form)].map(([name, value]) => [
    name,
    typeof value === "string" ? value : `${value.name}:${value.size}`,
  ])
  return new URLSearchParams(entries).toString()
}

function keepEdits(event) {
  const { attributeName } = event.detail
  if (attributeName !== "value" && attributeName !== "checked" && attributeName !== "selected")
    return
  const field =
    event.target instanceof HTMLOptionElement
      ? event.target.parentElement?.closest("select")
      : event.target
  const form = field?.form
  if (!form?.hasAttribute(ROOT)) return

  const unsent = (editedAt.get(field) ?? 0) > (sentAt.get(form) ?? 0)
  if (field === document.activeElement || unsent) event.preventDefault()
}
