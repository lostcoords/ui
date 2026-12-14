import { autoSubmitting } from "lostcoords/ui/helpers/auto_submission"
import { composing } from "lostcoords/ui/helpers/composing"
import { afterFormReset } from "lostcoords/ui/helpers/form_reset"
import { dispatchChange, initialOf, takeDrafts } from "lostcoords/ui/helpers/hidden_value"

// Every lc_tag_input on the page, now and later, through listeners on the document: a tag input
// carries no controller and costs nothing until it is reached. The server renders the chips with
// their hidden inputs disabled, and a field of the same tags separated by commas that submits in
// their place, which is all a page without JavaScript has. The first time the person reaches the
// tag input it takes over: the chips submit and the comma field no longer does.
//
// Enter, or a comma typed or pasted, adds what was typed; a pasted list adds each item; picking a
// suggestion adds it; Backspace in the empty field removes the last chip, and a chip's button
// removes it. A tag already there, or one past data-lc-tag-input-max, is refused. The status
// region reads out each change, and a hidden input dispatches input and change, which unsaved
// changes counts; a form's draft puts the tags back (helpers/hidden_value). `import "lostcoords/ui"`
// loads this and calls delegateTagInputs; calling it again does nothing.
const ROOT = ".lc-tag-input"
const FIELD = '[data-slot="tag-input-field"]'
// A comma, a Japanese or full-width comma, or a line break.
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
  // Before Turbo or the browser reads the form: what was typed and not yet added goes with it.
  document.addEventListener("submit", submitted, true)
  document.addEventListener("reset", (event) => {
    // Leave untouched fields on their comma-separated fallback.
    afterFormReset(event, () => {
      for (const root of event.target.querySelectorAll(ROOT)) {
        if (
          root.querySelector(FIELD).disabled ||
          !root.querySelector('[data-slot="tag-input-fallback"]').disabled
        )
          continue
        replaceTags(root, initialOf(root) ?? [])
        root.querySelector('[data-slot="tag-input-status"]').textContent = ""
      }
    })
  })
  takeDrafts(ROOT, restore)
}

function fieldOf(event) {
  const field = event.target
  return field.matches?.(FIELD) && !field.disabled ? field : null
}

// The chips submit from now on, and the comma field no longer does. A morph that brings back the
// server's markup brings back both halves of it, so the state is read from the field each time.
function takeOver(root) {
  const fallback = root.querySelector('[data-slot="tag-input-fallback"]')
  if (!fallback || fallback.disabled) return
  fallback.disabled = true
  for (const input of hiddenInputs(root)) input.disabled = false
}

function keydown(event) {
  const field = fieldOf(event)
  if (!field || composing(event)) return
  const root = field.closest(ROOT)

  if (event.key === "Enter" && field.value.trim()) {
    event.preventDefault()
    takeOver(root)
    add(root, [field.value])
  } else if (event.key === "Backspace" && field.value === "") {
    const last = root.querySelector('[data-slot="tag-input-tag"]:last-child')
    if (!last) return
    event.preventDefault()
    takeOver(root)
    remove(root, last)
  }
}

// A comma typed on any keyboard, including one that reports no key, ends a tag. A suggestion
// picked from the datalist arrives as an input that typing never sends.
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
  } else if (SEPARATORS.test(field.value)) {
    const parts = field.value.split(SEPARATORS)
    const rest = parts.pop()
    add(root, parts, rest.trimStart())
  }
}

// A text field drops a list's line breaks, so a list is split here; one tag pastes as text.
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
    // The box around the chips is the field's to the eye, so a press on it lands there.
    field.focus()
  }
}

function submitted(event) {
  if (autoSubmitting(event.target)) return
  for (const root of event.target.querySelectorAll?.(ROOT) ?? []) {
    const field = root.querySelector(FIELD)
    if (field.disabled || !field.value.trim()) continue
    takeOver(root)
    add(root, [field.value])
  }
}

function add(root, texts, rest = "") {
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

  // Drafts read the remainder alongside the chips, including after a refused tag.
  const field = root.querySelector(FIELD)
  field.value = rest
  if (added.length) dispatchChange(root)
  else field.dispatchEvent(new InputEvent("input", { bubbles: true }))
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

// A draft's tags, as the person left them.
function restore(root, entries) {
  takeOver(root)
  replaceTags(
    root,
    entries.map(([text]) => text),
  )
  dispatchChange(root)
}

function replaceTags(root, values) {
  const list = root.querySelector('[data-slot="tag-input-tags"]')
  list.replaceChildren(...values.map((text) => chip(root, text)))
}

// A chip from the server's own, rendered once into a <template>, so it reads in the page's language.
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

// A function, so a tag with a $ in it is inserted as it is.
function fill(pattern, text) {
  return pattern.replace("%{tag}", () => text)
}

function announce(root, messages) {
  const text = messages.filter(Boolean).join(" ")
  if (text) root.querySelector('[data-slot="tag-input-status"]').textContent = text
}
