import { keepThroughMorph } from "./morph.js"
import { restoreOnRetry, showRevertedToast } from "./requests.js"


const ROOT = "data-lc-optimistic"
const CHOICES = "input[type=checkbox], input[type=radio], select"
const FIELDS = `${CHOICES}, input:not([type]), input:is([type=text], [type=search], [type=email], [type=url], [type=tel], [type=number], [type=range])`

let delegated = false
const flights = new WeakMap()

export function delegateOptimistic() {
  if (delegated) return
  delegated = true

  document.addEventListener("submit", refuseSecond, { capture: true })
}

function refuseSecond(event) {
  if (flights.has(event.target)) event.preventDefault()
}

export function started(form) {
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

export function ended(form, { success, status = null, error = null, reported = false }) {
  const flight = flights.get(form)
  if (!flight) return

  flights.delete(form)
  for (const release of flight.releases) release()
  if (success) return confirm(flight)

  revert(flight)
  const reverted = revertFields(flight)
  if (success !== false) return
  const announced = new CustomEvent("lc-optimistic:reverted", {
    bubbles: true,
    cancelable: true,
    detail: { status, error },
  })
  ;(form.isConnected ? form : document).dispatchEvent(announced)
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

function revert({ changes }) {
  for (const { element, name, from, to } of changes.reverse()) {
    if (element.getAttribute(name) !== to) continue
    if (from === null) element.removeAttribute(name)
    else element.setAttribute(name, from)
  }
}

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

function confirm({ fields }) {
  for (const [field, sent] of fields) set(field, sent, true)
}

function revertFields({ fields }) {
  const reverted = []
  for (const [field, sent] of fields) {
    if (!field.isConnected || state(field) !== sent) continue
    set(field, confirmed(field))
    reverted.push([field, sent, state(field)])
  }
  return reverted
}

function restoreFields(reverted) {
  for (const [field, sent, back] of reverted) {
    if (field.isConnected && state(field) === back) set(field, sent)
  }
}
