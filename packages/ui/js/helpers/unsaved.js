import { Turbo } from "@hotwired/turbo-rails"
import { ask } from "lostcoords/ui/helpers/confirm"
import { arrivedBy } from "lostcoords/ui/helpers/features"
import { entriesOf, initialOf, OWNED, restoreDraft } from "lostcoords/ui/helpers/hidden_value"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"

// Unsaved changes, for every form with data-lc-warn-unsaved or data-lc-draft (lc_form_with
// warn_unsaved: and draft:), through listeners on the document.
//
// - Such a form carries data-lc-dirty while a value differs from its initial one, or from the
//   start when the server rendered it with errors, and dispatches lc-unsaved:change with { dirty }
//   when that changes.
// - A dirty data-lc-warn-unsaved form asks before the page goes: the browser's own question before
//   it unloads, lc_confirm_dialog with the form's question before a Turbo visit, Back and Forward
//   among them, but not before a stream's refresh on a page that morphs, which keeps the form. In a
//   dialog, it asks lc_confirm_dialog's data-lc-warn-unsaved-discard question before the dialog
//   closes, by any way (lc-sheet:before-close); Discard puts the form back as it was and closes
//   it. It stops asking while it submits, and for good once Turbo says it saved. A GET submit
//   saves nothing.
// - A data-lc-draft form keeps its changed values in the tab's sessionStorage, keyed by the page's
//   URL and the form's id (or action), and puts them back when the person comes back to the page:
//   Back or Forward, a reload or a Turbo restoration visit, never a fresh visit, which drops it. It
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
const submitting = new WeakSet()
const unsaved = new WeakMap()
// The person said to leave: nothing asks again until the next page loads.
let leaving = false
// Whether the page shown is one the person came back to, where a draft comes back.
const returning = () => ["reload", "back_forward", "restore"].includes(arrivedBy())
let delegated = false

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

  // A GET submit, such as a lookup button with formmethod="get" into a frame, saves nothing.
  document.addEventListener("turbo:submit-start", ({ target, detail: { formSubmission } }) => {
    if (target.matches(TRACKED) && !formSubmission.isSafe) submitting.add(target)
    guardUnload()
  })
  document.addEventListener("turbo:submit-end", ({ target, detail }) => {
    if (!target.matches(TRACKED) || detail.formSubmission.isSafe) return
    submitting.delete(target)
    if (detail.success) saved(target)
    guardUnload()
  })
  // A submit Turbo doesn't handle leaves the page with the values: the next page is the answer.
  window.addEventListener("submit", ({ target, submitter, defaultPrevented }) => {
    if (defaultPrevented || !target.matches(TRACKED)) return
    submitting.add(target)
    const method = submitter?.hasAttribute("formmethod") ? submitter.formMethod : target.method
    if (method !== "get") forget(target)
    guardUnload()
  })

  document.addEventListener("turbo:before-stream-render", noteRefresh)
  document.addEventListener("turbo:click", () => {
    refreshTo = null
  })
  document.addEventListener("turbo:before-visit", beforeVisit)
  // Before Turbo's own listener: a window's listeners run in the order they were added (in
  // Chromium, capture or not), and Turbo added its own as it started, so it goes after this one.
  window.addEventListener("popstate", beforeTraverse, { capture: true })
  const { onPopState, started } = Turbo.session.history ?? {}
  if (started && onPopState) {
    window.removeEventListener("popstate", onPopState, false)
    window.addEventListener("popstate", onPopState, false)
  }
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
  document.addEventListener("turbo:load", () => {
    leaving = false
    restore(document)
    guardUnload()
  })
  document.addEventListener("turbo:frame-load", ({ target }) => restore(target))
  if (document.readyState !== "loading") restore(document)
}

// --- Dirty ------------------------------------------------------------------------------------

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

// A Turbo refresh morphs the form against the server's, which doesn't know it is dirty.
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

// The form saved: what it shows now is what the server has, and a file it sent is saved.
function saved(form) {
  for (const control of fields(form)) {
    if (control.type === "checkbox" || control.type === "radio")
      control.defaultChecked = control.checked
    else if (control.tagName === "SELECT")
      for (const option of control.options) option.defaultSelected = option.selected
    // A file the form sent is on the server: the input starts over empty.
    else if (control.type === "file") control.value = ""
    else control.defaultValue = control.value
  }
  for (const { root } of ownedValues(form)) root.dataset.lcValue = valuesOf(root)
  unsaved.set(form, false)
  forget(form)
  track(form)
}

// --- Leaving ----------------------------------------------------------------------------------

function warning() {
  if (leaving) return null
  return [...document.querySelectorAll(WARNING)].find((form) => !submitting.has(form)) ?? null
}

// The listener is there only while a form would ask: a beforeunload listener keeps a page out of
// some browsers' back-forward cache.
let unloadGuarded = false
function guardUnload() {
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

// A stream's refresh (turbo_stream.refresh) on a page that morphs keeps the page and the form on
// it, so it doesn't ask. Turbo starts the refresh's visit a moment after the stream renders, once no
// other refresh follows, and its turbo:before-visit carries only the address, as a link to this
// page's does, whose visit replaces the page: the next visit after a refresh, to its address, is
// the refresh's, unless a link was clicked meanwhile.
let refreshTo = null
function noteRefresh(event) {
  const stream = event.target
  if (stream.getAttribute("action") !== "refresh") return
  const meta = document.head.querySelector('meta[name="turbo-refresh-method"]')
  if ((stream.getAttribute("method") || meta?.content) !== "morph") return
  const { render } = event.detail
  event.detail.render = (stream) => {
    refreshTo = new URL(stream.baseURI).href
    return render(stream)
  }
}

function beforeVisit(event) {
  const { url } = event.detail
  const refresh = url === refreshTo
  refreshTo = null
  const form = warning()
  if (!form || refresh) return
  event.preventDefault()
  askToLeave(form).then((leave) => {
    if (leave) Turbo.visit(url)
  })
}

// Back and Forward: Turbo restores the page from popstate, once the address has changed, with no
// turbo:before-visit. Before Turbo hears it, the history steps back to the page shown, and the form
// asks; Leave takes the same step again. A step while the question is open is undone too. Until the
// step is undone the address is the other page's: shown is the page's own, for its drafts.
let undoing = false
let asking = false
let shown = null
function beforeTraverse(event) {
  const to = event.state?.turbo?.restorationIndex
  const at = Turbo.session.history?.currentIndex
  if (to === undefined || at === undefined) return
  if (undoing && to === at) {
    undoing = false
    shown = null
    event.stopImmediatePropagation()
    return
  }
  const form = warning()
  if (to === at || !(form || asking)) return
  event.stopImmediatePropagation()
  undoing = true
  shown ??= Turbo.session.history.location ?? null
  history.go(at - to)
  if (asking) return
  asking = true
  askToLeave(form)
    .then((leave) => {
      if (leave) history.go(to - at)
    })
    .finally(() => {
      asking = false
    })
}

function askToLeave(form) {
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
  for (const { root, key } of ownedValues(form)) {
    if (all || changedOwned(root)) values[key] = entriesOf(root)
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
    for (const { root, name, key } of ownedValues(form)) {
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
