import { ask } from "lostcoords/ui/helpers/confirm"
import { arrivedBy } from "lostcoords/ui/helpers/features"
import { entriesOf, initialOf, OWNED, restoreDraft } from "lostcoords/ui/helpers/hidden_value"
import { host } from "lostcoords/ui/helpers/host"

// Unsaved changes, for every form with data-lc-warn-unsaved or data-lc-draft (lc_form_with
// warn_unsaved: and draft:), through listeners on the document.
//
// - Such a form carries data-lc-dirty while a value differs from its initial one, or from the
//   start when the server rendered it with errors, and dispatches lc-unsaved:change with { dirty }
//   when that changes.
// - A dirty data-lc-warn-unsaved form asks before the page goes: the browser's own question before
//   it unloads, and (in a host that swaps pages: hosts/turbo/unsaved) lc_confirm_dialog with the
//   form's question before a visit, Back and Forward among them, but not before a stream's refresh on a page that morphs, which keeps the form. In a
//   dialog, it asks lc_confirm_dialog's data-lc-warn-unsaved-discard question before the dialog
//   closes, by any way (lc-sheet:before-close); Discard puts the form back as it was and closes
//   it. It stops asking while it submits, and for good once the host says it saved. A GET submit
//   saves nothing.
// - A data-lc-draft form keeps its changed values in the tab's sessionStorage, keyed by the page's
//   URL and the form's id (or action), and puts them back when the person comes back to the page:
//   Back or Forward, a reload or a restoration visit, never a fresh visit, which drops it. It
//   dispatches lc-draft:restore with { names }. A password, a file and a hidden field are never
//   kept. Saving clears the draft, and so does saying Leave to the question.
// - A hidden field counts only when a control marks it as its value with data-lc-value
//   (helpers/hidden_value): a combobox's choice, a tag input's tags or a custom control's hidden
//   inputs change the form, go into its draft with their labels and come back. Every other hidden
//   field (the CSRF token, _method) is no change, and the fields inside such a control (its text
//   field, the select or comma field that stands in without JavaScript) count through it alone.
//
// `import "lostcoords/ui"` loads this and calls guardUnsaved.

const TRACKED = "form[data-lc-warn-unsaved], form[data-lc-draft]"
const WARNING = "form[data-lc-warn-unsaved][data-lc-dirty]"
const DRAFT = "form[data-lc-draft]"
const FIELDS = new Set(["INPUT", "SELECT", "TEXTAREA"])
const SKIPPED = new Set(["hidden", "submit", "button", "reset", "image"])
const SECRET = new Set(["password", "file"])
const QUESTION = "Leave this page?"

// Forms with a request in flight, and the forms the server rendered dirty.
const submitting = new WeakMap()
const unsaved = new WeakMap()
// The person said to leave: nothing asks again until the next page loads.
let leaving = false
// Whether the page shown is one the person came back to, where a draft comes back.
const returning = () => ["reload", "back_forward", "restore"].includes(arrivedBy())
let delegated = false
let shown = null

// What the host reports of its submissions, which hosts/turbo/unsaved wires: a form with a request
// in flight doesn't ask, and one the server took is saved. A GET submit saves nothing.
export function submitStart(form, safe, request) {
  if (form.matches(TRACKED) && !safe) submitting.set(form, { request, commit: snapshot(form) })
  guardUnload()
}

export function submitEnd(form, safe, success, request) {
  const pending = submitting.get(form)
  if (safe || !pending || pending.request !== request) return
  submitting.delete(form)
  if (success && form.matches(TRACKED)) pending.commit()
  guardUnload()
}

// The page's own address while the history is stepping, for its drafts' keys; null when it is shown.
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
  // reset fires before the form resets.
  document.addEventListener("reset", ({ target }) => {
    if (target.matches?.(TRACKED)) setTimeout(() => track(target))
  })

  // A submit the host doesn't handle leaves the page with the values: the next page is the answer.
  window.addEventListener("submit", ({ target, submitter, defaultPrevented }) => {
    if (defaultPrevented || !target.matches(TRACKED)) return
    submitting.set(target, null)
    const method = submitter?.hasAttribute("formmethod") ? submitter.formMethod : target.method
    if (method !== "get") forget(target)
    guardUnload()
  })

  document.addEventListener("lc-sheet:before-close", beforeClose)
  // A method="dialog" form's own submit is what it does with its values, not a discard; a submit
  // button with formmethod="dialog" is a Cancel.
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

// --- Dirty ------------------------------------------------------------------------------------

function track(form) {
  if (!unsaved.has(form)) unsaved.set(form, form.hasAttribute("data-lc-dirty"))
  const dirty =
    unsaved.get(form) ||
    fields(form).some(changedFrom) ||
    ownedValues(form).some(({ root, pending }) => pending?.value.trim() || changedOwned(root))
  if (form.matches(DRAFT)) keep(form)
  if (dirty !== form.hasAttribute("data-lc-dirty")) {
    form.toggleAttribute("data-lc-dirty", dirty)
    form.dispatchEvent(new CustomEvent("lc-unsaved:change", { bubbles: true, detail: { dirty } }))
  }
  holdDirty(form, dirty)
  guardUnload()
}

// A refresh morphs the form against the server's, which doesn't know it is dirty.
const holds = new WeakMap()
function holdDirty(form, dirty) {
  if (dirty && !holds.has(form)) holds.set(form, host.keep(form, ["data-lc-dirty"]))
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

// Each control in the form that keeps its value in hidden inputs, keyed in a draft as a field is,
// by its name and its place among those of that name, behind a mark no field name has. The key is
// the one it had when first seen, as the server rendered it: a control may rename its inputs.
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
      // A tag still being typed goes with an explicit Save, but remains text in
      // a draft and never enters the baseline acknowledged by an autosave.
      const pending = root.querySelector('[data-slot="tag-input-field"]')
      return { root, pending, ...ownedKeys.get(root) }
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
    // With no value attribute, the initial value is the type's default, not "".
    const initial = control.cloneNode()
    initial.value = control.defaultValue
    return control.value !== initial.value
  }
  return control.value !== control.defaultValue
}

function selected(select) {
  return [...select.options].map((option) => option.selected).join()
}

// A single select with no selected option starts on its first.
function initiallySelected(select) {
  const options = [...select.options]
  const first =
    select.multiple || select.size > 1 || options.some((option) => option.defaultSelected)
  return options.map((option, index) => option.defaultSelected || (!first && index === 0)).join()
}

// A response acknowledges the values at submission, even if the person has moved on.
// Update defaults only on the original controls. A replacement file is still unsent.
function snapshot(form) {
  const updates = []
  for (const control of fields(form)) {
    if (control.type === "checkbox" || control.type === "radio") {
      const checked = control.checked
      updates.push(() => {
        control.defaultChecked = checked
      })
    } else if (control.tagName === "SELECT") {
      for (const option of control.options) {
        const selected = option.selected
        updates.push(() => {
          option.defaultSelected = selected
        })
      }
    } else if (control.type === "file") {
      const files = control.files
      updates.push(() => {
        if (control.files === files) control.value = ""
      })
    } else {
      const value = control.value
      updates.push(() => {
        control.defaultValue = value
      })
    }
  }
  for (const { root } of ownedValues(form)) {
    const values = valuesOf(root)
    updates.push(() => {
      root.dataset.lcValue = values
    })
  }
  return () => {
    for (const update of updates) update()
    unsaved.set(form, false)
    track(form)
  }
}

// --- Leaving ----------------------------------------------------------------------------------

export function warning() {
  if (leaving) return null
  return [...document.querySelectorAll(WARNING)].find((form) => !submitting.has(form)) ?? null
}

// The listener is there only while a form would ask: a beforeunload listener keeps a page out of
// some browsers' back-forward cache.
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

// A dialog closing with a dirty form in it asks first; Discard puts the form back and closes it.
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

// --- Drafts -----------------------------------------------------------------------------------

function draftKey(form) {
  const { pathname, search } = shown ?? location
  return `lc-draft:${pathname}${search}:${form.id || form.getAttribute("action") || ""}`
}

// Each kept field by its name and its place among the fields of that name.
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

// The fields that changed; every field of a form the server rendered dirty, whose initial values
// are what failed to save.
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
  for (const { root, key, pending } of ownedValues(form)) {
    if (all || changedOwned(root)) values[key] = entriesOf(root)
    if (pending?.value.trim()) values[`${key}\u0000text`] = pending.value
  }
  try {
    if (Object.keys(values).length) sessionStorage.setItem(draftKey(form), JSON.stringify(values))
    else sessionStorage.removeItem(draftKey(form))
  } catch {
    // Storage is full or off: the form works without a draft.
  }
}

function forget(form) {
  if (!form.matches(DRAFT)) return
  try {
    sessionStorage.removeItem(draftKey(form))
  } catch {
    // Storage is off: there is no draft.
  }
}

// A form seen for the first time: on a page the person came back to, its draft comes back; on a
// fresh visit the draft goes, unless the server rendered the form dirty, when what it shows is the
// draft.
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
    // The component puts its own value back, now or once it starts, and says it changed.
    const components = []
    for (const { root, name, key, pending } of ownedValues(form)) {
      const text = values[`${key}\u0000text`]
      if (pending && text && pending.value !== text) {
        pending.value = text
        components.push(name)
      }
      if (!(key in values) || JSON.stringify(values[key]) === JSON.stringify(entriesOf(root)))
        continue
      restoreDraft(root, values[key])
      // A root that rendered no input is named by the inputs the draft gave it.
      if (name) components.push(name)
      else components.push(...values[key].map(([, , named]) => named).filter(Boolean))
    }
    // Scripts that follow a field (a counter, an autogrow, live validation) hear what changed.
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

// Whether the value changed.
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
