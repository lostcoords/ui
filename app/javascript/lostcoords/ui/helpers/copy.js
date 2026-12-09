// Every lc_copy_button on the page, now and later, through one click listener on the document: a
// copy button carries no controller and costs nothing until it is pressed. It copies its value
// (data-lc-copy-value) or the text of the element its data-lc-copy-source names (an input's or
// textarea's value), shows copied or error (data-state) with the state's icon and label, says so in
// its status region, and reads as before once data-lc-copy-reset-after milliseconds have passed.
// The root dispatches lc-copy:copied with { text } or lc-copy:error with { error }.
// `import "lostcoords/ui"` calls delegateCopy; calling it again does nothing.

const ROOT = '[data-slot="copy-button"]'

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
  // A page Turbo kept for Back comes back as it was first shown, not mid-confirmation.
  document.addEventListener("turbo:before-render", ({ detail: { newBody } }) => {
    for (const root of newBody.querySelectorAll(`${ROOT}:not([data-state="idle"])`)) reset(root)
  })
}

async function copy(root, button) {
  let state = copies.get(root)
  if (!state) copies.set(root, (state = { request: null, resetting: null }))
  if (state.request || button.disabled) return

  clearTimeout(state.resetting)
  reset(root)
  const request = Symbol()
  state.request = request
  button.setAttribute("aria-busy", "true")

  try {
    let text = root.dataset.lcCopyValue ?? ""
    if (root.hasAttribute("data-lc-copy-source")) {
      const source = document.getElementById(root.dataset.lcCopySource)
      if (!source) throw new Error("Copy source not found")
      text = source.matches("input, textarea") ? source.value : source.textContent
    }
    await navigator.clipboard.writeText(text)
    if (state.request !== request) return
    show(root, "copied")
    announce(root, "copied")
    dispatch(root, "lc-copy:copied", { text })
  } catch (error) {
    if (state.request !== request) return
    show(root, "error")
    announce(root, "error")
    dispatch(root, "lc-copy:error", { error })
  } finally {
    if (state.request === request) {
      state.request = null
      button.removeAttribute("aria-busy")
      state.resetting = setTimeout(() => reset(root), Number(root.dataset.lcCopyResetAfter) || 0)
    }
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
  const label = content.querySelector('[data-slot="copy-label"]')
  if (label && content.dataset[name] !== undefined) {
    // The label is the icon, then its text.
    const text = label.lastChild
    if (text?.nodeType === Node.TEXT_NODE) text.data = content.dataset[name]
    else label.append(content.dataset[name])
  }
  content.dataset.lcCopySwap = content.dataset.lcCopySwap === "a" ? "b" : "a"
}

function announce(root, name) {
  const status = root.querySelector("[data-lc-copy-status]")
  if (status) status.textContent = name ? status.dataset[name] : ""
}

// As the lc-copy controller did: bubbling and cancelable, from the copy button's root.
function dispatch(root, type, detail) {
  root.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable: true, detail }))
}
