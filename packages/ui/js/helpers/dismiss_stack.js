import { composing } from "lostcoords/ui/helpers/composing"
import { settleFocus } from "lostcoords/ui/helpers/focus"

// Everything open that a person can dismiss, in the order it opened: dialogs, menus, popovers,
// tooltips. The last one opened closes first, which is the order the top layer stacks them in.
// The stack owns Escape, a press outside, Android's Back, an overlay removed from the page while
// open, and leaving the page.
const stack = []
export const MODAL_LAYER = "data-modal-layer"
let pressedBackdrop = false
let removals = null

// element is what counts as inside. close(event) closes it and may return false to stay open, such
// as while a dialog asks whether to discard changes. modal: true is a <dialog> shown modally: the
// page behind it is out of reach, and its backdrop closes it. restoreFocus runs after a close by
// Escape or Back. leave closes it at once, with no exit, as the page is left (a panel; a dialog
// stays for its page). removed runs if element left the page while still open. outside: false is
// for a mode of the page rather than a panel over it, such as selecting rows: a press elsewhere
// leaves it on, and Escape still ends it.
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
    // Back closes the top one, requestClose() its own.
    entry.cancel = (event) => {
      event.preventDefault()
      const target = event.isTrusted ? topEntry() : entry
      if (target) closeEntry(target)
    }
    element.addEventListener("cancel", entry.cancel)
    // A panel tied to its trigger in CSS scrolls with the page (data-lc-page-scrolls).
    entry.releaseScroll = element.hasAttribute("data-lc-page-scrolls") ? () => {} : holdScroll()
    updateModals()
  } else if ("CloseWatcher" in window) {
    // A manual popover gets no close watcher of its own, so Back would leave the page.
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
  entry.element.removeAttribute(MODAL_LAYER)
  updateModals()
}

// A covered sheet keeps its native dialog, scroll position and form alive. The phone layout
// paints only the top surface, then reveals the previous one when the top actually closes.
function updateModals() {
  const modals = stack.filter((entry) => entry.modal)
  const front = modals.at(-1)
  for (const entry of modals) {
    if (entry !== front) entry.element.setAttribute(MODAL_LAYER, "covered")
    else if (modals.length > 1) entry.element.setAttribute(MODAL_LAYER, "front")
    else entry.element.removeAttribute(MODAL_LAYER)
  }
  document.dispatchEvent(new CustomEvent("lc:modal-change"))
}

// An overlay playing its exit where the browser can't transition one that has closed (Safari,
// Firefox; helpers/top_layer.js): it stays open in its closed pose, and on the stack, until the exit
// ends. It is gone as far as a person can tell, so nothing goes to it: not Escape, a press, Back,
// a shortcut, a toast or a poll's pause. So is a modal dialog close() has shut, until its close
// event.
const leaving = (entry) =>
  entry.element.hasAttribute("data-closing") || (entry.modal && !entry.element.open)

// The last one opened that isn't leaving: the one Escape, Back or its backdrop closes.
const topEntry = () => stack.findLast((entry) => !leaving(entry))

// The top modal <dialog>, if any: the page is limited to it. Shortcuts and toasts stay inside it.
// A dialog that has closed or left the page stays on the stack until its close event or its
// removal is noticed, and is not it: a toast region moved into it would come straight back out and
// move in again, forever. Nor is one leaving: until its exit ends, the page's shortcuts would do
// nothing and ? would list none. inert: true counts a leaving one, which still makes the page
// behind it inert, live regions included, until it closes.
export function topModalElement({ inert = false } = {}) {
  const modal = stack.findLast(
    (entry) =>
      entry.modal && entry.element.open && entry.element.isConnected && (inert || !leaving(entry)),
  )
  const unregistered = inert ? "dialog:modal" : "dialog:modal:not([data-closing])"
  return modal?.element ?? [...document.querySelectorAll(unregistered)].at(-1) ?? null
}

// Closes the top one that isn't leaving; returns whether there was one.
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
  // Escape that cancels an IME conversion is the input method's. Chromium still sends the close
  // request (a dialog's cancel, the CloseWatcher), the key's default action, so that is cancelled.
  if (composing(event)) return event.preventDefault()
  if (clearSearchField(event)) return

  // With only exits playing, Escape is the page's, as it is once they end.
  if (!closeTopDismissable(event)) return
  event.preventDefault()
  event.stopImmediatePropagation()
}

// Escape in a search field that has text clears it, as a native search field does, and only the
// next Escape closes the overlay around it. So does Escape in a combobox whose popup is closed.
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

// A press outside closes every panel it is outside of, from the top down, as far as the first one
// it is inside or the modal dialog they are in. The press goes on to whatever it landed on.
function dismissOnPress(event) {
  const top = topEntry()
  // The dialog element itself is its backdrop, or its own padding, which is inside its box.
  pressedBackdrop = top?.modal && event.target === top.element && outsideBox(top.element, event)
  for (const entry of stack.toReversed()) {
    if (leaving(entry)) continue
    if (entry.modal || entry.element.contains(event.target)) break
    if (entry.outside) closeEntry(entry, event, { restore: false })
  }
}

// A modal closes on a click on its backdrop, not on the press: a touch that closed it on the press
// would land its click on the page underneath. The press must have started there too, so text
// selected by dragging out of the dialog doesn't close it.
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

// A cached page never keeps an open panel. A region replaced in place (a frame) leaves the rest.
function leavePage(event) {
  if (event.detail && event.detail.target !== document) return
  for (const entry of stack.toReversed()) entry.leave?.()
}

// A stream or a morph can remove an open overlay with no close event.
function dropRemoved() {
  for (const entry of stack.filter((entry) => !entry.element.isConnected)) {
    unregister(entry)
    entry.removed?.()
  }
}

// The page doesn't scroll behind a modal dialog. The stylesheet locks it
// (html[data-lc-scroll-lock] { overflow: hidden }), so the page stays where it is and
// window.scrollY stays true. PIN_BODY is the 0.17 lock, which pins the body instead: turn it on
// if a browser scrolls the page behind a dialog anyway.
const PIN_BODY = false
let holds = 0
let pinnedAt = 0

// Locks the page's scroll until the returned function is called. Holds add up.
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

// A page snapshotted for Back while its body was pinned comes back pinned.
document.addEventListener("lc:leave", ({ detail: { incoming } }) => {
  if (PIN_BODY && incoming)
    Object.assign(incoming.style, { inlineSize: "", position: "", inset: "", top: "" })
})
