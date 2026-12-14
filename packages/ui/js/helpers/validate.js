import { formEdits } from "lostcoords/ui/helpers/form_edits"
import { host } from "lostcoords/ui/helpers/host"

// Live validation for every form with data-lc-validate (lc_form_with validate: true), through
// listeners on the document. As a person leaves a field they changed (or pauses typing, with
// data-lc-validate="input"), the form sends itself with X-Lc-Validate naming the fields that changed
// and X-Lc-Touched every field changed so far. The action validates without saving and renders the
// form again (lc_validating?); the kit morphs only the changed fields' groups (an lc_field, an
// lc_fieldset or a choice) from the answer, keeping every value, the focus and the caret.
//
// A field's error that the answer makes appear, or change, is said once in a polite status region
// the kit adds to the form (data-lc-validate-status); an error that stays is not said again. An
// error summary on the page loses the errors the answer no longer has, and goes when none is left.
//
// One request at a time per form: what changes meanwhile goes in the next one. A real submit cancels
// a validation. The host morphs the groups (host.morph: Turbo.morphElements, which needs Turbo 8.0.18 or newer, or
// htmx's outerMorph), so it runs under both. The form carries data-lc-validating while one is in flight, and dispatches
// lc-validate:start (cancelable) and lc-validate:end with { names, success, response, error }, as
// Turbo's submit-start and submit-end do. `import "lostcoords/ui"` loads this and calls
// delegateValidation.

const FORM = "form[data-lc-validate]"
const GROUP = ".lc-field, .lc-fieldset"
const ERROR = '[data-slot="field-error"]'
const SUMMARY = '[data-slot="error-summary"]'
const SUMMARY_ITEM = '[data-slot="error-summary-list"] > li'
const DELAY = 400

// Per form, once a person has changed one of its fields.
const forms = new WeakMap()
let deferForComposition

export function delegateValidation() {
  if (deferForComposition) return

  deferForComposition = formEdits(
    ({ type, target }) => {
      if (type === "change") queue(target, 0)
      else if (target.form?.dataset.lcValidate === "input") queue(target, delayOf(target.form))
    },
    (form) => schedule(form, forms.get(form), 0),
  )
  // A real submit answers for every field: what a validation would say comes too late.
  document.addEventListener("submit", ({ target }) => cancel(target), { capture: true })
}

function queue(control, delay) {
  const form = control.form
  if (!control.name || control.type === "file" || !form?.matches(FORM)) return

  let state = forms.get(form)
  if (!state) {
    state = { touched: new Set(), pending: new Set(), sent: new Map(), timer: null, request: null }
    forms.set(form, state)
  }
  state.pending.add(control.name)
  schedule(form, state, delay)
}

function schedule(form, state, delay) {
  clearTimeout(state.timer)
  state.timer = setTimeout(() => {
    state.timer = null
    if (!state.request) run(form, state)
  }, delay)
}

function cancel(form) {
  const state = forms.get(form)
  if (!state) return
  clearTimeout(state.timer)
  state.pending.clear()
  state.request?.abort()
  state.request = null
  form.removeAttribute("data-lc-validating")
}

async function run(form, state) {
  // A field still being typed in waits for its pause.
  while (state.pending.size && !state.timer && !deferForComposition(form)) {
    const data = new FormData(form)
    // A field the last request sent as it is now has its answer already.
    const names = [...state.pending].filter(
      (name) => state.sent.get(name) !== sentValue(data, name),
    )
    state.pending.clear()
    if (!names.length) return

    for (const name of names) {
      state.touched.add(name)
      state.sent.set(name, sentValue(data, name))
    }
    if (!dispatch(form, "lc-validate:start", { names })) continue

    // A status region says only what changes after it is on the page: it goes there before the answer.
    statusOf(form)
    const request = new AbortController()
    state.request = request
    form.setAttribute("data-lc-validating", "")
    let response = null
    let html = null
    let error = null
    try {
      response = await send(form, data, names, touchedNames(form, state), request.signal)
      html = await response.text()
    } catch (caught) {
      error = caught
    }
    // A submit took over while it ran.
    if (state.request !== request) return
    state.request = null
    form.removeAttribute("data-lc-validating")

    // An action that saved and redirected has not checked lc_validating?.
    if (response?.redirected)
      console.error(`${form.action} saved instead of validating: return early when lc_validating?`)
    const success =
      Boolean(html) && !response.redirected && (response.ok || response.status === 422)
    if (success) await update(form, html, names)
    dispatch(form, "lc-validate:end", { names, success, response, error })
  }
}

function send(form, data, names, touched, signal) {
  // Files go with the real submit, not with every change.
  for (const [name, value] of [...data]) if (value instanceof File) data.delete(name)
  const get = form.method === "get"
  const url = new URL(form.action)
  if (get) url.search = new URLSearchParams(data).toString()
  return fetch(url, {
    method: get ? "GET" : "POST",
    body: get ? null : data,
    signal,
    headers: {
      Accept: "text/html, application/xhtml+xml",
      "X-Lc-Validate": names.map(encodeURIComponent).join(" "),
      "X-Lc-Touched": touched.map(encodeURIComponent).join(" "),
    },
  })
}

// What the person changed, and what already shows an error (after a failed submit, every field
// with one): its error stays until the field is right.
function touchedNames(form, state) {
  const invalid = [...form.elements].filter(
    (control) => control.name && control.getAttribute("aria-invalid") === "true",
  )
  return [...new Set([...state.touched, ...invalid.map((control) => control.name)])]
}

async function update(form, html, names) {
  const answer = new DOMParser().parseFromString(html, "text/html")
  const next =
    (form.id && answer.getElementById(form.id)) ||
    [...answer.forms].find((other) => other.getAttribute("action") === form.getAttribute("action"))
  if (!next) return

  const groups = new Map()
  for (const name of names) {
    const control = controlsNamed(form, name)[0]
    const counterpart =
      (control?.id && next.querySelector(`#${CSS.escape(control.id)}`)) ||
      controlsNamed(next, name)[0]
    if (control && counterpart) groups.set(groupOf(control), groupOf(counterpart))
  }
  const said = []
  for (const [group, counterpart] of groups) {
    const before = errorOf(group)
    await morph(group, counterpart)
    const after = errorOf(group)
    if (after && after !== before) said.push(after)
  }
  if (said.length) announce(form, said.join(" "))
  pruneSummary(form, next)
}

function errorOf(group) {
  return [...group.querySelectorAll(ERROR)].map(textOf).join(" ")
}

function textOf(element) {
  return element.textContent.trim().replace(/\s+/g, " ")
}

function statusOf(form) {
  let status = form.querySelector(":scope > [data-lc-validate-status]")
  if (!status) {
    status = document.createElement("p")
    status.className = "lc-sr-only"
    status.setAttribute("role", "status")
    status.setAttribute("data-lc-validate-status", "")
    form.append(status)
  }
  return status
}

// The same words again change the region by a space, so a screen reader says them again.
function announce(form, text) {
  const status = statusOf(form)
  status.textContent = status.textContent === text ? `${text}\u00a0` : text
}

// The summary keeps only the errors the answer still lists: one that is gone never stays. A new
// error shows at its field and in the status region, not in the summary, an alert that would
// interrupt.
function pruneSummary(form, next) {
  const summary = form.querySelector(SUMMARY) ?? document.querySelector(SUMMARY)
  if (!summary) return
  const answer = next.querySelector(SUMMARY) ?? next.ownerDocument.querySelector(SUMMARY)
  const listed = new Set([...(answer?.querySelectorAll(SUMMARY_ITEM) ?? [])].map(textOf))
  for (const item of summary.querySelectorAll(SUMMARY_ITEM)) {
    if (!listed.has(textOf(item))) item.remove()
  }
  if (!summary.querySelector(SUMMARY_ITEM)) summary.remove()
}

// The answer's values are what the person had when it was sent; the screen keeps what they have
// now, and each control's initial value, which form.reset() and the unsaved-changes guard read.
async function morph(group, counterpart) {
  const controls = group.matches("input, select, textarea")
    ? [group]
    : [...group.querySelectorAll("input, select, textarea")]
  const releases = controls.flatMap((control) => [
    host.keep(control, ["value", "checked"]),
    ...[...(control.options ?? [])].map((option) => host.keep(option, ["selected"])),
  ])
  // A textarea's initial value is its text.
  for (const textarea of counterpart.querySelectorAll("textarea")) {
    const current = textarea.id && group.querySelector(`#${CSS.escape(textarea.id)}`)
    if (current) textarea.textContent = current.defaultValue
  }
  try {
    await host.morph(group, counterpart)
  } finally {
    for (const release of releases) release()
  }
}

function groupOf(control) {
  return control.closest(GROUP) ?? control.closest(".lc-choice") ?? control
}

function controlsNamed(form, name) {
  return [...form.elements].filter((control) => control.name === name)
}

function sentValue(data, name) {
  return JSON.stringify(
    data.getAll(name).map((value) => (value instanceof File ? value.name : value)),
  )
}

function delayOf(form) {
  const delay = Number(form.dataset.lcValidateDelay)
  return Number.isFinite(delay) && form.dataset.lcValidateDelay !== "" ? delay : DELAY
}

function dispatch(form, type, detail) {
  const cancelable = type === "lc-validate:start"
  return form.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable, detail }))
}
