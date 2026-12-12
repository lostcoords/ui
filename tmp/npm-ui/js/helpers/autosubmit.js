import { arrivedBy } from "./features.js"
import { host } from "./host.js"


const ROOT = "data-lc-autosubmit"
const ON_CONNECT = `form[${ROOT}="connect"]`
const DELAY = 300
const TYPED =
  "textarea, input:not([type]), input:is([type=text], [type=search], [type=email], [type=url], [type=tel], [type=password], [type=number], [type=range])"

let delegated = false
const timers = new WeakMap()
const sentFields = new WeakMap()
const waiting = new WeakSet()
let edits = 0
const editedAt = new WeakMap()
const sentAt = new WeakMap()
const latest = new WeakMap()
const unconfirmed = new WeakMap()

export function delegateAutosubmit() {
  if (delegated) return
  delegated = true

  host.keepIf(keepsEdit)
  document.addEventListener("input", changed)
  document.addEventListener("change", changed)
  document.addEventListener("compositionend", changed)
  document.addEventListener("keydown", entered)
  document.addEventListener("lc:arrive", ({ detail: { kind, target } }) => {
    if (kind === "load" || kind === "restore") submitArrived(document, !returning())
    else if (kind === "frame") submitArrived(target, true)
    else if (kind === "stream") submitArrived(document, true)
  })
  submitArrived(document, !returning())
}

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
  const mode = form.getAttribute(ROOT)
  const typed = control.matches(TYPED) && event.type !== "change"
  if (mode === "connect" || (mode === "change" && typed)) return
  schedule(form, typed ? Number(form.getAttribute(`${ROOT}-delay`) || DELAY) : 0)
}

function entered(event) {
  if (event.key !== "Enter" || event.defaultPrevented || event.isComposing) return
  if (event.keyCode === 229) return
  const field = event.target
  if (!(field instanceof HTMLInputElement) || !field.matches(TYPED)) return
  if (field.form?.getAttribute(ROOT) !== "change") return
  event.preventDefault()
  schedule(field.form, 0)
}

const returning = () => ["back_forward", "restore"].includes(arrivedBy())
const arrived = new WeakSet()

function submitArrived(root, send) {
  if (document.documentElement.hasAttribute("data-turbo-preview")) return
  for (const form of root.querySelectorAll(ON_CONNECT)) {
    if (arrived.has(form)) continue
    arrived.add(form)
    if (send) form.requestSubmit()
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
  if (fields(form) === sentFields.get(form)) return
  form.requestSubmit()
}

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

function fields(form) {
  const entries = [...new FormData(form)].map(([name, value]) => [
    name,
    typeof value === "string" ? value : `${value.name}:${value.size}`,
  ])
  return new URLSearchParams(entries).toString()
}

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
