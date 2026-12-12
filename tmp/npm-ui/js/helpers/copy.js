
const ROOT = '[data-slot="copy"]'
const FALLBACK = '[data-slot="copy-fallback"]'

const copies = new WeakMap()
let delegated = false

export function delegateCopy() {
  if (delegated) return
  delegated = true

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.(`${ROOT} > button`)
    if (button) copy(button.parentElement, button)
  })
  document.addEventListener("focusin", ({ target }) => {
    if (target.matches?.(FALLBACK)) target.select()
  })
  document.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target.matches?.(FALLBACK)) event.preventDefault()
  })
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
  const request = Symbol()
  state.request = request
  button.setAttribute("aria-busy", "true")
  let text = null

  try {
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
    if (text !== null) offer(root, text)
    dispatch(root, "lc-copy:error", { error })
  } finally {
    if (state.request === request) {
      state.request = null
      button.removeAttribute("aria-busy")
      state.resetting = setTimeout(() => reset(root), Number(root.dataset.lcCopyResetAfter) || 0)
    }
  }
}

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

function sharable(data) {
  if (!navigator.canShare || navigator.canShare(data)) return data
  if (!data.files) return null
  const rest = { ...data }
  delete rest.files
  return navigator.canShare(rest) ? rest : null
}

async function share(data) {
  try {
    await navigator.share(data)
    return "shared"
  } catch (error) {
    return error?.name === "AbortError" ? "dismissed" : null
  }
}

function offer(root, text) {
  const source = root.hasAttribute("data-lc-copy-source")
    ? document.getElementById(root.dataset.lcCopySource)
    : null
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
    field.focus()
    field.select()
  }
}

function reset(root) {
  show(root, "idle")
  announce(root, null)
  root.querySelector(":scope > button")?.removeAttribute("aria-busy")
}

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

function dispatch(root, type, detail) {
  const event = new CustomEvent(type, {
    bubbles: true,
    cancelable: type === "lc-copy:before-share",
    detail,
  })
  root.dispatchEvent(event)
  return event
}
