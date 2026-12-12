import { settleFocus } from "./focus.js"

const stack = []
let pressedBackdrop = false
let removals = null

export function registerDismissable({
  element,
  close,
  modal = false,
  outside = true,
  restoreFocus,
  leave,
  removed,
}) {
  const entry = { element, close, modal, outside, restoreFocus, leave, removed }
  if (stack.length === 0) listen(true)
  stack.push(entry)

  if (modal) {
    entry.cancel = (event) => {
      event.preventDefault()
      const target = event.isTrusted ? topEntry() : entry
      if (target) closeEntry(target)
    }
    element.addEventListener("cancel", entry.cancel)
    entry.releaseScroll = element.hasAttribute("data-lc-page-scrolls") ? () => {} : holdScroll()
    document.dispatchEvent(new CustomEvent("lc:modal-change"))
  } else if ("CloseWatcher" in window) {
    try {
      entry.watcher = new CloseWatcher()
      entry.watcher.onclose = () => closeEntry(entry)
    } catch {
      entry.watcher = null
    }
  }

  return () => unregister(entry)
}

function unregister(entry) {
  const index = stack.indexOf(entry)
  if (index < 0) return

  stack.splice(index, 1)
  if (stack.length === 0) listen(false)
  entry.watcher?.destroy()
  if (!entry.modal) return

  entry.element.removeEventListener("cancel", entry.cancel)
  entry.releaseScroll()
  document.dispatchEvent(new CustomEvent("lc:modal-change"))
}

const leaving = (entry) =>
  entry.element.hasAttribute("data-closing") || (entry.modal && !entry.element.open)

const topEntry = () => stack.findLast((entry) => !leaving(entry))

export function topModalElement({ inert = false } = {}) {
  const modal = stack.findLast(
    (entry) =>
      entry.modal && entry.element.open && entry.element.isConnected && (inert || !leaving(entry)),
  )
  const unregistered = inert ? "dialog:modal" : "dialog:modal:not([data-closing])"
  return modal?.element ?? [...document.querySelectorAll(unregistered)].at(-1) ?? null
}

export function closeTopDismissable(event) {
  const entry = topEntry()
  if (!entry) return false

  closeEntry(entry, event)
  return true
}

function closeEntry(entry, event, { restore = true } = {}) {
  if (entry.close(event) === false || !restore) return

  entry.restoreFocus?.()
  settleFocus()
}

function listen(on) {
  const method = on ? "addEventListener" : "removeEventListener"
  document[method]("keydown", dismissOnEscape, true)
  document[method]("pointerdown", dismissOnPress, true)
  document[method]("click", dismissOnBackdrop, true)
  document[method]("lc:leave", leavePage)
  if (on) {
    removals = new MutationObserver(dropRemoved)
    removals.observe(document, { childList: true, subtree: true })
  } else {
    removals.disconnect()
  }
}

function dismissOnEscape(event) {
  if (event.key !== "Escape") return
  if (event.isComposing || event.keyCode === 229) return
  if (clearSearchField(event)) return

  if (!closeTopDismissable(event)) return
  event.preventDefault()
  event.stopImmediatePropagation()
}

function clearSearchField(event) {
  const field = event.target
  if (!(field instanceof HTMLInputElement) || field.value === "") return false
  const combobox =
    field.getAttribute("role") === "combobox" && field.getAttribute("aria-expanded") !== "true"
  if (field.type !== "search" && !combobox) return false
  if (!topEntry()?.element.contains(field)) return false

  event.preventDefault()
  event.stopImmediatePropagation()
  field.value = ""
  field.dispatchEvent(new Event("input", { bubbles: true }))
  return true
}

const outsideBox = (element, { clientX, clientY }) => {
  const box = element.getBoundingClientRect()
  return clientX < box.left || clientX > box.right || clientY < box.top || clientY > box.bottom
}

function dismissOnPress(event) {
  const top = topEntry()
  pressedBackdrop = top?.modal && event.target === top.element && outsideBox(top.element, event)
  for (const entry of stack.toReversed()) {
    if (leaving(entry)) continue
    if (entry.modal || entry.element.contains(event.target)) break
    if (entry.outside) closeEntry(entry, event, { restore: false })
  }
}

function dismissOnBackdrop(event) {
  const top = topEntry()
  if (
    pressedBackdrop &&
    top?.modal &&
    event.target === top.element &&
    outsideBox(top.element, event)
  )
    closeEntry(top, event)
  pressedBackdrop = false
}

function leavePage(event) {
  if (event.detail && event.detail.target !== document) return
  for (const entry of stack.toReversed()) entry.leave?.()
}

function dropRemoved() {
  for (const entry of stack.filter((entry) => !entry.element.isConnected)) {
    unregister(entry)
    entry.removed?.()
  }
}

const PIN_BODY = false
let holds = 0
let pinnedAt = 0

export function holdScroll() {
  holds++
  syncScrollLock()

  let held = true
  return () => {
    if (!held) return
    held = false
    holds--
    syncScrollLock()
  }
}

function syncScrollLock() {
  const locked = holds > 0
  if (locked === document.documentElement.hasAttribute("data-lc-scroll-lock")) return

  document.documentElement.toggleAttribute("data-lc-scroll-lock", locked)
  if (!PIN_BODY) return

  const { style } = document.body
  if (locked) {
    pinnedAt = window.scrollY
    Object.assign(style, {
      inlineSize: getComputedStyle(document.body).inlineSize,
      position: "fixed",
      inset: "0",
      top: `-${pinnedAt}px`,
    })
  } else {
    Object.assign(style, { inlineSize: "", position: "", inset: "", top: "" })
    window.scrollTo({ top: pinnedAt, behavior: "instant" })
  }
}

document.addEventListener("lc:leave", ({ detail: { incoming } }) => {
  if (PIN_BODY && incoming)
    Object.assign(incoming.style, { inlineSize: "", position: "", inset: "", top: "" })
})
