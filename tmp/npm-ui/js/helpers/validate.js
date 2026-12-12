import { Turbo } from "@hotwired/turbo-rails"
import { keepThroughMorph } from "./morph.js"


const FORM = "form[data-lc-validate]"
const GROUP = ".lc-field, .lc-fieldset"
const ERROR = '[data-slot="field-error"]'
const SUMMARY = '[data-slot="error-summary"]'
const SUMMARY_ITEM = '[data-slot="error-summary-list"] > li'
const DELAY = 400

const forms = new WeakMap()
let delegated = false

export function delegateValidation() {
  if (delegated) return
  delegated = true

  document.addEventListener("change", ({ target }) => queue(target, 0))
  document.addEventListener("input", ({ target }) => {
    if (target.form?.dataset.lcValidate === "input") queue(target, delayOf(target.form))
  })
  document.addEventListener("submit", ({ target }) => cancel(target), { capture: true })
}

function queue(control, delay) {
  const form = control.form
  if (!control.name || control.type === "file" || !form?.matches(FORM)) return
  if (!Turbo.morphElements) {
    console.error("lc_form_with(validate:) needs Turbo 8.0.18 or newer, for Turbo.morphElements")
    return
  }

  let state = forms.get(form)
  if (!state) {
    state = { touched: new Set(), pending: new Set(), sent: new Map(), timer: null, request: null }
    forms.set(form, state)
  }
  state.pending.add(control.name)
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
  while (state.pending.size && !state.timer) {
    const data = new FormData(form)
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
    if (state.request !== request) return
    state.request = null
    form.removeAttribute("data-lc-validating")

    if (response?.redirected)
      console.error(`${form.action} saved instead of validating: return early when lc_validating?`)
    const success =
      Boolean(html) && !response.redirected && (response.ok || response.status === 422)
    if (success) update(form, html, names)
    dispatch(form, "lc-validate:end", { names, success, response, error })
  }
}

function send(form, data, names, touched, signal) {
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

function touchedNames(form, state) {
  const invalid = [...form.elements].filter(
    (control) => control.name && control.getAttribute("aria-invalid") === "true",
  )
  return [...new Set([...state.touched, ...invalid.map((control) => control.name)])]
}

function update(form, html, names) {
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
    morph(group, counterpart)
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

function announce(form, text) {
  const status = statusOf(form)
  status.textContent = status.textContent === text ? `${text}\u00a0` : text
}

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

function morph(group, counterpart) {
  const controls = group.matches("input, select, textarea")
    ? [group]
    : [...group.querySelectorAll("input, select, textarea")]
  const releases = controls.flatMap((control) => [
    keepThroughMorph(control, ["value", "checked"]),
    ...[...(control.options ?? [])].map((option) => keepThroughMorph(option, ["selected"])),
  ])
  for (const textarea of counterpart.querySelectorAll("textarea")) {
    const current = textarea.id && group.querySelector(`#${CSS.escape(textarea.id)}`)
    if (current) textarea.textContent = current.defaultValue
  }
  try {
    Turbo.morphElements(group, counterpart)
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
