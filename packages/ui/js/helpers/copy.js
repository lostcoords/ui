import { composing } from "lostcoords/ui/helpers/composing"

// Every lc_copy_button on the page, now and later, through one click listener on the document: a
// copy button carries no controller and costs nothing until it is pressed. It copies its value
// (data-lc-copy-value) or the text of the element its data-lc-copy-source names (an input's or
// textarea's value), shows copied or error (data-state) with the state's icon and label, says so in
// its status region, and reads as before once data-lc-copy-reset-after milliseconds have passed.
// The root dispatches lc-copy:copied with { text } or lc-copy:error with { error }.
//
// A share button (data-lc-copy-share, { title, text, url }) opens the device's share sheet where the
// browser has one and can share that data, and copies where it can't. Just before the sheet opens
// the root dispatches lc-copy:before-share with { data }: a listener may add files to data, such as
// a picture made on the page, which go only where the browser can share them; one that cancels it
// shares (or doesn't) itself. The sheet is its own confirmation: once something was shared the
// button stays idle and the root dispatches lc-copy:shared with { data }. Closing the sheet without
// sharing (AbortError) is no failure and does nothing; any other refusal falls back to copying.
//
// Where the clipboard refuses, the text is left to copy by hand, as window.prompt once offered it:
// the root's read-only field (data-slot="copy-fallback") shows it, focused and selected, until the
// next press; a source: field is focused and selected instead, and other source text selected.
// `import "lostcoords/ui"` calls delegateCopy; calling it again does nothing.

const ROOT = '[data-slot="copy"]'
const FALLBACK = '[data-slot="copy-fallback"]'

// Per copy button, only once it has been pressed: the write in flight and the pending reset.
const copies = new WeakMap()
let delegated = false

export function delegateCopy() {
  if (delegated) return
  delegated = true

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.(`${ROOT} > button`)
    if (button) copy(button.parentElement, button)
  })
  // The fallback field selects its text as it takes focus, and Enter in it submits no form.
  document.addEventListener("focusin", ({ target }) => {
    if (target.matches?.(FALLBACK)) target.select()
  })
  document.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !composing(event) && event.target.matches?.(FALLBACK))
      event.preventDefault()
  })
  // A page the host kept for Back comes back as it was first shown, not mid-confirmation.
  document.addEventListener("lc:leave", ({ detail: { incoming } }) => {
    if (!incoming) return
    for (const root of incoming.querySelectorAll(`${ROOT}:not([data-state="idle"])`)) reset(root)
    for (const field of incoming.querySelectorAll(`${ROOT} > ${FALLBACK}`)) field.hidden = true
  })
}

async function copy(root, button) {
  let state = copies.get(root)
  if (!state) copies.set(root, (state = { request: null, resetting: null }))
  if (state.request || button.disabled) return

  clearTimeout(state.resetting)
  reset(root)
  const field = root.querySelector(`:scope > ${FALLBACK}`)
  if (field) field.hidden = true
  const focus = document.activeElement
  const request = Symbol()
  state.request = request
  button.setAttribute("aria-busy", "true")
  let text = null

  try {
    // The share sheet needs the click's activation, so it opens before anything is awaited.
    const offered = shareData(root)
    if (offered && dispatch(root, "lc-copy:before-share", { data: offered }).defaultPrevented)
      return
    const data = offered && sharable(offered)
    if (data) {
      const shared = await share(data)
      if (state.request !== request) return
      if (shared) {
        if (shared === "shared") dispatch(root, "lc-copy:shared", { data })
        return
      }
    }
    const source = root.hasAttribute("data-lc-copy-source")
      ? document.getElementById(root.dataset.lcCopySource)
      : null
    if (root.hasAttribute("data-lc-copy-source") && !source)
      throw new Error("Copy source not found")
    text = !source
      ? (root.dataset.lcCopyValue ?? "")
      : source.matches("input, textarea")
        ? source.value
        : source.textContent
    await navigator.clipboard.writeText(text)
    if (state.request !== request) return
    show(root, "copied")
    announce(root, "copied")
    dispatch(root, "lc-copy:copied", { text })
  } catch (error) {
    if (state.request !== request) return
    show(root, "error")
    announce(root, "error")
    if (text !== null) offer(root, text, document.activeElement === focus)
    dispatch(root, "lc-copy:error", { error })
  } finally {
    if (state.request === request) {
      state.request = null
      button.removeAttribute("aria-busy")
      state.resetting = setTimeout(() => reset(root), Number(root.dataset.lcCopyResetAfter) || 0)
    }
  }
}

// What the button offers to share, or null for a copy button or a page without the share sheet.
function shareData(root) {
  if (!root.hasAttribute("data-lc-copy-share") || typeof navigator.share !== "function") return null
  let data
  try {
    data = JSON.parse(root.dataset.lcCopyShare)
  } catch {
    return null
  }
  return data && typeof data === "object" ? data : null
}

// The data the browser can share: all of it, or without the files where it takes no files, or null.
function sharable(data) {
  if (!navigator.canShare || navigator.canShare(data)) return data
  if (!data.files) return null
  const rest = { ...data }
  delete rest.files
  return navigator.canShare(rest) ? rest : null
}

// "shared", "dismissed" when the person closed the sheet, or null when the browser refused and the
// button copies instead. It never rejects.
async function share(data) {
  try {
    await navigator.share(data)
    return "shared"
  } catch (error) {
    return error?.name === "AbortError" ? "dismissed" : null
  }
}

// Leaves the text the clipboard refused where the person can copy it: selected in its source, or in
// the root's own field. A late rejection must not take focus back after Tab.
function offer(root, text, select) {
  const source = root.hasAttribute("data-lc-copy-source")
    ? document.getElementById(root.dataset.lcCopySource)
    : null
  if (source && !select) return
  if (source?.matches("input, textarea")) {
    source.focus()
    source.select()
  } else if (source) {
    getSelection()?.selectAllChildren(source)
  } else {
    const field = root.querySelector(`:scope > ${FALLBACK}`)
    if (!field) return
    field.value = text
    field.hidden = false
    if (select) field.focus()
  }
}

function reset(root) {
  show(root, "idle")
  announce(root, null)
  root.querySelector(":scope > button")?.removeAttribute("aria-busy")
}

// The button's one content takes the state's label, and rises into place when the state changes.
function show(root, name) {
  if (root.dataset.state === name) return
  root.dataset.state = name
  const content = root.querySelector('[data-slot="copy-content"]')
  if (!content) return
  const text = content.querySelector('[data-slot="copy-text"]')
  if (text && content.dataset[name] !== undefined) text.textContent = content.dataset[name]
  content.dataset.lcCopySwap = content.dataset.lcCopySwap === "a" ? "b" : "a"
}

function announce(root, name) {
  const status = root.querySelector("[data-lc-copy-status]")
  if (status) status.textContent = name ? status.dataset[name] : ""
}

// As the lc-copy controller did: bubbling, from the copy button's root; only before-share cancels.
function dispatch(root, type, detail) {
  const event = new CustomEvent(type, {
    bubbles: true,
    cancelable: type === "lc-copy:before-share",
    detail,
  })
  root.dispatchEvent(event)
  return event
}
