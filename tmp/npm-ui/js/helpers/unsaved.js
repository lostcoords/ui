import { ask } from "./confirm.js"
import { arrivedBy } from "./features.js"
import { entriesOf, initialOf, OWNED, restoreDraft } from "./hidden_value.js"
import { keepThroughMorph } from "./morph.js"


const TRACKED = "form[data-lc-warn-unsaved], form[data-lc-draft]"
const WARNING = "form[data-lc-warn-unsaved][data-lc-dirty]"
const DRAFT = "form[data-lc-draft]"
const FIELDS = new Set(["INPUT", "SELECT", "TEXTAREA"])
const SKIPPED = new Set(["hidden", "submit", "button", "reset", "image"])
const SECRET = new Set(["password", "file"])
const QUESTION = "Leave this page?"

const submitting = new WeakSet()
const unsaved = new WeakMap()
let leaving = false
const returning = () => ["reload", "back_forward", "restore"].includes(arrivedBy())
let delegated = false
let shown = null

export function submitStart(form, safe) {
  if (form.matches(TRACKED) && !safe) submitting.add(form)
  guardUnload()
}

export function submitEnd(form, safe, success) {
  if (!form.matches(TRACKED) || safe) return
  submitting.delete(form)
  if (success) saved(form)
  guardUnload()
}

export function showing(location) {
  shown = location
}

export function guardUnsaved() {
  if (delegated) return
  delegated = true

  const changed = ({ target }) => {
    if (target.form?.matches(TRACKED)) track(target.form)
  }
  document.addEventListener("input", changed)
  document.addEventListener("change", changed)
  document.addEventListener("reset", ({ target }) => {
    if (target.matches?.(TRACKED)) setTimeout(() => track(target))
  })

  window.addEventListener("submit", ({ target, submitter, defaultPrevented }) => {
    if (defaultPrevented || !target.matches(TRACKED)) return
    submitting.add(target)
    const method = submitter?.hasAttribute("formmethod") ? submitter.formMethod : target.method
    if (method !== "get") forget(target)
    guardUnload()
  })

  document.addEventListener("lc-sheet:before-close", beforeClose)
  document.addEventListener(
    "submit",
    ({ target, submitter }) => {
      if (target.method !== "dialog" || submitter?.hasAttribute("formmethod")) return
      closingBy = target
      queueMicrotask(() => {
        closingBy = null
      })
    },
    { capture: true },
  )
  document.addEventListener("lc:arrive", ({ detail: { kind, target } }) => {
    if (kind === "frame") return restore(target)
    if (kind !== "load" && kind !== "restore") return
    leaving = false
    restore(document)
    guardUnload()
  })
  if (document.readyState !== "loading") restore(document)
}


function track(form) {
  if (!unsaved.has(form)) unsaved.set(form, form.hasAttribute("data-lc-dirty"))
  const dirty =
    unsaved.get(form) ||
    fields(form).some(changedFrom) ||
    ownedValues(form).some(({ root }) => changedOwned(root))
  if (form.matches(DRAFT)) keep(form)
  if (dirty !== form.hasAttribute("data-lc-dirty")) {
    form.toggleAttribute("data-lc-dirty", dirty)
    form.dispatchEvent(new CustomEvent("lc-unsaved:change", { bubbles: true, detail: { dirty } }))
  }
  holdDirty(form, dirty)
  guardUnload()
}

const holds = new WeakMap()
function holdDirty(form, dirty) {
  if (dirty && !holds.has(form)) holds.set(form, keepThroughMorph(form, ["data-lc-dirty"]))
  if (!dirty && holds.has(form)) {
    holds.get(form)()
    holds.delete(form)
  }
}

function fields(form) {
  return [...form.elements].filter(
    (control) =>
      FIELDS.has(control.tagName) &&
      control.name &&
      !SKIPPED.has(control.type) &&
      !control.closest(OWNED),
  )
}

const ownedKeys = new WeakMap()
function ownedValues(form) {
  const seen = new Map()
  return [...form.querySelectorAll(OWNED)]
    .filter((root) => initialOf(root))
    .map((root) => {
      const name =
        (root.matches("input[name]") ? root : root.querySelector("input[name]"))?.name ?? ""
      const index = seen.get(name) ?? 0
      seen.set(name, index + 1)
      if (!ownedKeys.has(root)) ownedKeys.set(root, { name, key: `\u0001${name}\u0000${index}` })
      return { root, ...ownedKeys.get(root) }
    })
}

const valuesOf = (root) => JSON.stringify(entriesOf(root).map(([value]) => value))
const changedOwned = (root) => valuesOf(root) !== JSON.stringify(initialOf(root))

function changedFrom(control) {
  if (control.type === "checkbox" || control.type === "radio")
    return control.checked !== control.defaultChecked
  if (control.type === "file") return control.files.length > 0
  if (control.tagName === "SELECT") return selected(control) !== initiallySelected(control)
  if (control.type === "range" || control.type === "color") {
    const initial = control.cloneNode()
    initial.value = control.defaultValue
    return control.value !== initial.value
  }
  return control.value !== control.defaultValue
}

function selected(select) {
  return [...select.options].map((option) => option.selected).join()
}

function initiallySelected(select) {
  const options = [...select.options]
  const first =
    select.multiple || select.size > 1 || options.some((option) => option.defaultSelected)
  return options.map((option, index) => option.defaultSelected || (!first && index === 0)).join()
}

function saved(form) {
  for (const control of fields(form)) {
    if (control.type === "checkbox" || control.type === "radio")
      control.defaultChecked = control.checked
    else if (control.tagName === "SELECT")
      for (const option of control.options) option.defaultSelected = option.selected
    else if (control.type === "file") control.value = ""
    else control.defaultValue = control.value
  }
  for (const { root } of ownedValues(form)) root.dataset.lcValue = valuesOf(root)
  unsaved.set(form, false)
  forget(form)
  track(form)
}


export function warning() {
  if (leaving) return null
  return [...document.querySelectorAll(WARNING)].find((form) => !submitting.has(form)) ?? null
}

let unloadGuarded = false
export function guardUnload() {
  const guard = Boolean(warning())
  if (guard === unloadGuarded) return
  unloadGuarded = guard
  if (guard) window.addEventListener("beforeunload", beforeUnload)
  else window.removeEventListener("beforeunload", beforeUnload)
}

function beforeUnload(event) {
  if (!warning()) return
  event.preventDefault()
  event.returnValue = ""
}

export function askToLeave(form) {
  return ask(form.dataset.lcWarnUnsaved || QUESTION, {
    description: form.dataset.lcWarnUnsavedDescription || null,
    accept: form.dataset.lcWarnUnsavedAccept || null,
    destructive: true,
  }).then((leave) => {
    if (!leave) return false
    leaving = true
    for (const discarded of document.querySelectorAll(`${WARNING}[data-lc-draft]`))
      forget(discarded)
    guardUnload()
    return true
  })
}

const discarding = new WeakSet()
let closingBy = null
function beforeClose(event) {
  const dialog = event.target
  if (leaving || discarding.has(dialog)) return
  const form = [...dialog.querySelectorAll(WARNING)].find(
    (form) => !submitting.has(form) && form !== closingBy,
  )
  if (!form) return
  event.preventDefault()
  const { value } = event.detail
  ask(form.dataset.lcWarnUnsavedDiscard || form.dataset.lcWarnUnsaved || QUESTION, {
    description: form.dataset.lcWarnUnsavedDescription || null,
    accept: form.dataset.lcWarnUnsavedDiscardAccept || null,
    destructive: true,
  }).then((discard) => {
    if (!discard || !dialog.open) return
    for (const dirty of dialog.querySelectorAll(WARNING)) {
      dirty.reset()
      forget(dirty)
      track(dirty)
    }
    discarding.add(dialog)
    try {
      dialog.close(value)
    } finally {
      discarding.delete(dialog)
    }
  })
}


function draftKey(form) {
  const { pathname, search } = shown ?? location
  return `lc-draft:${pathname}${search}:${form.id || form.getAttribute("action") || ""}`
}

function draftFields(form) {
  const seen = new Map()
  return fields(form)
    .filter((control) => !SECRET.has(control.type))
    .map((control) => {
      const index = seen.get(control.name) ?? 0
      seen.set(control.name, index + 1)
      return { control, key: `${control.name}\u0000${index}` }
    })
}

function keep(form) {
  const values = {}
  const all = unsaved.get(form)
  for (const { control, key } of draftFields(form)) {
    if (!all && !changedFrom(control)) continue
    if (control.type === "checkbox" || control.type === "radio") values[key] = control.checked
    else if (control.tagName === "SELECT")
      values[key] = [...control.options]
        .filter((option) => option.selected)
        .map((option) => option.value)
    else values[key] = control.value
  }
  for (const { root, key } of ownedValues(form)) {
    if (all || changedOwned(root)) values[key] = entriesOf(root)
  }
  try {
    if (Object.keys(values).length) sessionStorage.setItem(draftKey(form), JSON.stringify(values))
    else sessionStorage.removeItem(draftKey(form))
  } catch {
  }
}

function forget(form) {
  if (!form.matches(DRAFT)) return
  try {
    sessionStorage.removeItem(draftKey(form))
  } catch {
  }
}

const restored = new WeakSet()
function restore(root) {
  for (const form of root.querySelectorAll(DRAFT)) {
    if (restored.has(form)) continue
    restored.add(form)
    if (!returning()) {
      if (form.hasAttribute("data-lc-dirty")) track(form)
      else forget(form)
      continue
    }
    let values
    try {
      values = JSON.parse(sessionStorage.getItem(draftKey(form)) ?? "null")
    } catch {
      values = null
    }
    if (!values) continue

    const changed = []
    for (const { control, key } of draftFields(form)) {
      if (!(key in values) || !put(control, values[key])) continue
      changed.push(control)
    }
    const components = []
    for (const { root, name, key } of ownedValues(form)) {
      if (!(key in values) || JSON.stringify(values[key]) === JSON.stringify(entriesOf(root)))
        continue
      restoreDraft(root, values[key])
      if (name) components.push(name)
      else components.push(...values[key].map(([, , named]) => named).filter(Boolean))
    }
    for (const control of changed) {
      control.dispatchEvent(new Event("input", { bubbles: true }))
      control.dispatchEvent(new Event("change", { bubbles: true }))
    }
    track(form)
    if (changed.length || components.length) {
      const names = [...new Set([...changed.map((control) => control.name), ...components])]
      form.dispatchEvent(new CustomEvent("lc-draft:restore", { bubbles: true, detail: { names } }))
    }
  }
}

function put(control, value) {
  if (control.type === "checkbox" || control.type === "radio") {
    if (control.checked === value) return false
    control.checked = value
  } else if (control.tagName === "SELECT") {
    const before = selected(control)
    for (const option of control.options) option.selected = value.includes(option.value)
    return selected(control) !== before
  } else {
    if (control.value === value) return false
    control.value = value
  }
  return true
}
