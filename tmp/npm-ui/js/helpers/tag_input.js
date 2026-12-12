import { dispatchChange, takeDrafts } from "./hidden_value.js"

const ROOT = ".lc-tag-input"
const FIELD = '[data-slot="tag-input-field"]'
const SEPARATORS = /[,、，\r\n]/

let delegated = false

export function delegateTagInputs() {
  if (delegated) return
  delegated = true

  document.addEventListener("focusin", (event) => {
    const root = event.target.closest?.(ROOT)
    if (root) takeOver(root)
  })
  document.addEventListener("keydown", keydown)
  document.addEventListener("input", typed)
  document.addEventListener("compositionend", typed)
  document.addEventListener("paste", pasted)
  document.addEventListener("click", clicked)
  document.addEventListener("submit", submitted, true)
  takeDrafts(ROOT, restore)
}

function fieldOf(event) {
  const field = event.target
  return field.matches?.(FIELD) && !field.disabled ? field : null
}

function takeOver(root) {
  const fallback = root.querySelector('[data-slot="tag-input-fallback"]')
  if (!fallback || fallback.disabled) return
  fallback.disabled = true
  for (const input of hiddenInputs(root)) input.disabled = false
}

function keydown(event) {
  const field = fieldOf(event)
  if (!field || event.isComposing || event.keyCode === 229) return
  const root = field.closest(ROOT)

  if (event.key === "Enter" && field.value.trim()) {
    event.preventDefault()
    takeOver(root)
    add(root, [field.value])
    field.value = ""
  } else if (event.key === "Backspace" && field.value === "") {
    const last = root.querySelector('[data-slot="tag-input-tag"]:last-child')
    if (!last) return
    event.preventDefault()
    takeOver(root)
    remove(root, last)
  }
}

function typed(event) {
  const field = fieldOf(event)
  if (!field || event.isComposing) return
  const root = field.closest(ROOT)
  takeOver(root)

  const picked =
    event.type === "input" &&
    (!(event instanceof InputEvent) || event.inputType === "insertReplacementText")
  if (picked && field.value.trim()) {
    add(root, [field.value])
    field.value = ""
  } else if (SEPARATORS.test(field.value)) {
    const parts = field.value.split(SEPARATORS)
    const rest = parts.pop()
    add(root, parts)
    field.value = rest.trimStart()
  }
}

function pasted(event) {
  const field = fieldOf(event)
  const text = event.clipboardData?.getData("text") ?? ""
  if (!field || !SEPARATORS.test(text)) return
  event.preventDefault()
  const root = field.closest(ROOT)
  takeOver(root)
  const { value, selectionStart, selectionEnd } = field
  add(
    root,
    `${value.slice(0, selectionStart)}${text}${value.slice(selectionEnd)}`.split(SEPARATORS),
  )
  field.value = ""
}

function clicked(event) {
  const root = event.target.closest?.(ROOT)
  const field = root?.querySelector(FIELD)
  if (!field || field.disabled) return

  const button = event.target.closest('[data-slot="tag-input-remove"]')
  if (button) {
    takeOver(root)
    remove(root, button.closest('[data-slot="tag-input-tag"]'))
    field.focus()
  } else if (!event.target.closest('[data-slot="tag-input-tag"], input')) {
    field.focus()
  }
}

function submitted(event) {
  for (const root of event.target.querySelectorAll?.(ROOT) ?? []) {
    const field = root.querySelector(FIELD)
    if (field.disabled || !field.value.trim()) continue
    takeOver(root)
    add(root, [field.value])
    field.value = ""
  }
}

function add(root, texts) {
  const list = root.querySelector('[data-slot="tag-input-tags"]')
  const max = Number(root.dataset.lcTagInputMax) || Number.POSITIVE_INFINITY
  const tags = hiddenInputs(root).map((input) => input.value.toLocaleLowerCase())
  const added = []
  const repeated = []
  let full = false

  for (const text of texts.map((text) => text.trim()).filter(Boolean)) {
    const key = text.toLocaleLowerCase()
    if (tags.includes(key)) {
      if (!repeated.includes(text)) repeated.push(text)
    } else if (tags.length >= max) {
      full = true
      break
    } else {
      list.append(chip(root, text))
      tags.push(key)
      added.push(text)
    }
  }

  if (added.length) dispatchChange(root)
  announce(root, [
    added.length && message(root, "added", added.join(", ")),
    repeated.length && message(root, "duplicate", repeated.join(", ")),
    full && message(root, "full"),
  ])
}

function remove(root, tag) {
  const text = tag.querySelector('input[type="hidden"]').value
  tag.remove()
  dispatchChange(root)
  announce(root, [message(root, "removed", text)])
}

function restore(root, entries) {
  takeOver(root)
  const list = root.querySelector('[data-slot="tag-input-tags"]')
  list.replaceChildren(...entries.map(([text]) => chip(root, text)))
  dispatchChange(root)
}

function chip(root, text) {
  const tag = root
    .querySelector('[data-slot="tag-input-template"]')
    .content.firstElementChild.cloneNode(true)
  tag.querySelector('[data-slot="tag-input-text"]').textContent = text
  const button = tag.querySelector('[data-slot="tag-input-remove"]')
  button.setAttribute("aria-label", fill(button.getAttribute("aria-label"), text))
  const input = tag.querySelector('input[type="hidden"]')
  input.value = text
  input.disabled = false
  return tag
}

function hiddenInputs(root) {
  return [...root.querySelectorAll('[data-slot="tag-input-tags"] input[type="hidden"]')]
}

function message(root, name, text = "") {
  return fill(root.querySelector('[data-slot="tag-input-status"]').dataset[name], text)
}

function fill(pattern, text) {
  return pattern.replace("%{tag}", () => text)
}

function announce(root, messages) {
  const text = messages.filter(Boolean).join(" ")
  if (text) root.querySelector('[data-slot="tag-input-status"]').textContent = text
}
