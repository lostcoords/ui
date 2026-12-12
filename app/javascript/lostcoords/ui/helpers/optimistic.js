import { keepThroughMorph } from "lostcoords/ui/helpers/morph"
import { restoreOnRetry, showRevertedToast } from "lostcoords/ui/helpers/requests"

// Every form marked data-lc-optimistic, through listeners on the document: the page shows the
// answer before the server gives it, and takes it back if the server doesn't. The attribute holds
// JSON, { selector: { attribute: value } }: as Turbo starts the submission each attribute is set
// (null removes it) on the elements the selector finds, :scope being the form and ":scope …" inside
// it, any other selector in the document. A checkbox, radio, select, or a text, number or range
// field the person changed shows the change already. `import "lostcoords/ui"` loads this and calls
// delegateOptimistic; calling it again does nothing.
//
// While the request runs a morph leaves those attributes alone, and the form refuses a second
// submit. If it fails (an error response, or no answer) each attribute that still holds the value
// set gets its old one back, each field still as sent goes back to what the page last confirmed,
// and the form dispatches lc-optimistic:reverted. Unless that is cancelled, the request toasts say
// the change wasn't saved; a 5xx or a lost connection has its own toast with Retry, which puts the
// change back on the fields still as they went back, and sends it again. A textarea and a password
// field are left as typed.

const ROOT = "data-lc-optimistic"
const CHOICES = "input[type=checkbox], input[type=radio], select"
const FIELDS = `${CHOICES}, input:not([type]), input:is([type=text], [type=search], [type=email], [type=url], [type=tel], [type=number], [type=range])`

let delegated = false
// Per form, the submission in flight: what was set, and the fields as sent.
const flights = new WeakMap()

export function delegateOptimistic() {
  if (delegated) return
  delegated = true

  document.addEventListener("submit", refuseSecond, { capture: true })
  document.addEventListener("turbo:submit-start", started)
  document.addEventListener("turbo:submit-end", ended)
}

// Before Turbo hears it: Turbo leaves a submit event that was prevented alone.
function refuseSecond(event) {
  if (flights.has(event.target)) event.preventDefault()
}

function started({ detail: { formSubmission } }) {
  const form = formSubmission.formElement
  if (!form.hasAttribute(ROOT)) return

  const changes = []
  const releases = []
  for (const [selector, attributes] of Object.entries(declared(form))) {
    for (const element of find(form, selector)) {
      const names = Object.keys(attributes)
      for (const name of names) {
        const value = attributes[name] === null ? null : String(attributes[name])
        changes.push({ element, name, from: element.getAttribute(name), to: value })
        if (value === null) element.removeAttribute(name)
        else element.setAttribute(name, value)
      }
      releases.push(keepThroughMorph(element, names))
    }
  }
  const fields = [...form.querySelectorAll(FIELDS)].map((field) => [field, state(field)])
  flights.set(form, { changes, releases, fields })
}

function ended(event) {
  const { formSubmission, success, error, fetchResponse } = event.detail
  const form = formSubmission.formElement
  const flight = flights.get(form)
  if (!flight) return

  flights.delete(form)
  for (const release of flight.releases) release()
  if (success) return confirm(flight)

  revert(flight)
  const reverted = revertFields(flight)
  // Only a real failure is announced: a submission Turbo dropped for another has no answer.
  if (success !== false) return
  const announced = new CustomEvent("lc-optimistic:reverted", {
    bubbles: true,
    cancelable: true,
    detail: { status: fetchResponse?.statusCode ?? null, error: error ?? null },
  })
  ;(form.isConnected ? form : document).dispatchEvent(announced)
  // A 5xx or a lost connection has its own toast already, with Retry.
  // A 409 that says it is still processing is sent again by the kit, with its change.
  const reported =
    error || fetchResponse?.serverError || fetchResponse?.header("Lc-Failure") === "processing"
  if (reported) restoreOnRetry(form, () => restoreFields(reverted))
  else if (!announced.defaultPrevented) showRevertedToast()
}

function declared(form) {
  const source = form.getAttribute(ROOT)
  if (!source) return {}
  try {
    const parsed = JSON.parse(source)
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch (error) {
    console.error(`lostcoords-ui: ${ROOT} is not JSON`, form, error)
    return {}
  }
}

function find(form, selector) {
  if (selector === ":scope") return [form]
  if (selector.startsWith(":scope")) return [...form.querySelectorAll(selector)]
  return [...document.querySelectorAll(selector)]
}

// The last change wins: an attribute something else has changed since is left as it is.
function revert({ changes }) {
  for (const { element, name, from, to } of changes.reverse()) {
    if (element.getAttribute(name) !== to) continue
    if (from === null) element.removeAttribute(name)
    else element.setAttribute(name, from)
  }
}

// A field's value as a string: a choice whether it is checked, a select which options are.
function state(field) {
  if (field instanceof HTMLSelectElement)
    return [...field.options].map((option) => option.selected).join()
  return field.matches(CHOICES) ? String(field.checked) : field.value
}

function confirmed(field) {
  if (field instanceof HTMLSelectElement)
    return [...field.options].map((option) => option.defaultSelected).join()
  return field.matches(CHOICES) ? String(field.defaultChecked) : field.defaultValue
}

// A select whose options changed meanwhile is left as it is.
function set(field, value, defaults = false) {
  if (field instanceof HTMLSelectElement) {
    const selected = value.split(",")
    if (selected.length !== field.options.length) return
    for (const [index, option] of [...field.options].entries()) {
      option[defaults ? "defaultSelected" : "selected"] = selected[index] === "true"
    }
  } else if (field.matches(CHOICES)) {
    field[defaults ? "defaultChecked" : "checked"] = value === "true"
  } else {
    field[defaults ? "defaultValue" : "value"] = value
  }
}

// What the page last confirmed is each field's default: the server's, or the last saved.
function confirm({ fields }) {
  for (const [field, sent] of fields) set(field, sent, true)
}

// Each field still as sent goes back; returns them, with what they went back to.
function revertFields({ fields }) {
  const reverted = []
  for (const [field, sent] of fields) {
    if (!field.isConnected || state(field) !== sent) continue
    set(field, confirmed(field))
    reverted.push([field, sent, state(field)])
  }
  return reverted
}

// Retry: each field still as it went back shows what was sent again.
function restoreFields(reverted) {
  for (const [field, sent, back] of reverted) {
    if (field.isConnected && state(field) === back) set(field, sent)
  }
}
