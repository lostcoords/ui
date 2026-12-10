import { keepThroughMorph } from "lostcoords/ui/helpers/morph"
import { showRequestToast } from "lostcoords/ui/helpers/requests"

// Every form marked data-lc-optimistic, through listeners on the document: the page shows the
// answer before the server gives it, and takes it back if the server doesn't. The attribute holds
// JSON, { selector: { attribute: value } }: as Turbo starts the submission each attribute is set
// (null removes it) on the elements the selector finds, :scope being the form and ":scope …" inside
// it, any other selector in the document. A checkbox, radio or select the person changed shows the
// change already. `import "lostcoords/ui"` loads this and calls delegateOptimistic; calling it
// again does nothing.
//
// While the request runs a morph leaves those attributes alone, and the form refuses a second
// submit. If it fails (an error response, or no answer) each attribute that still holds the value
// set gets its old one back, each choice still as sent goes back to what the page last confirmed,
// and the form dispatches lc-optimistic:reverted. Unless that is cancelled, the request toasts say
// the change wasn't saved; a 5xx or a lost connection has its own toast with Retry.

const ROOT = "data-lc-optimistic"
const CHOICES = "input[type=checkbox], input[type=radio], select"

let delegated = false
// Per form, the submission in flight: what was set, and the choices as sent.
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
  const choices = [...form.querySelectorAll(CHOICES)].map((control) => [control, state(control)])
  flights.set(form, { changes, releases, choices })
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
  revertChoices(flight)
  // Only a real failure is announced: a submission Turbo dropped for another has no answer.
  if (success !== false) return
  const reverted = new CustomEvent("lc-optimistic:reverted", {
    bubbles: true,
    cancelable: true,
    detail: { status: fetchResponse?.statusCode ?? null, error: error ?? null },
  })
  ;(form.isConnected ? form : document).dispatchEvent(reverted)
  // A 5xx or a lost connection has its own toast already, with Retry.
  const reported = error || fetchResponse?.serverError
  if (!reverted.defaultPrevented && !reported) showRequestToast("reverted")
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

function state(control) {
  if (control instanceof HTMLSelectElement)
    return [...control.options].map((option) => option.selected).join()
  return control.checked
}

// What the page last confirmed is each choice's default: the server's, or the last saved.
function confirm({ choices }) {
  for (const [control] of choices) {
    if (control instanceof HTMLSelectElement) {
      for (const option of control.options) option.defaultSelected = option.selected
    } else {
      control.defaultChecked = control.checked
    }
  }
}

function revertChoices({ choices }) {
  for (const [control, sent] of choices) {
    if (!control.isConnected || state(control) !== sent) continue
    if (control instanceof HTMLSelectElement) {
      for (const option of control.options) option.selected = option.defaultSelected
    } else {
      control.checked = control.defaultChecked
    }
  }
}
