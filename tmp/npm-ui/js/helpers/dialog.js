import { registerDismissable } from "./dismiss_stack.js"
import { currentOpener, returnFocus, settleFocus } from "./focus.js"
import { keepThroughMorph } from "./morph.js"
import { position } from "./place.js"
import { isSheetViewport } from "./viewport.js"

const registrations = new WeakMap()
const EDGE = 16

const MARK = "lcDialog"
document.addEventListener("lc:leave", ({ detail: { incoming } }) => {
  for (const dialog of incoming?.querySelectorAll("dialog[data-lc-dialog]") ?? []) {
    dialog.removeAttribute("open")
    dialog.removeAttribute("data-closing")
    delete dialog.dataset[MARK]
  }
})

export function openDialog(dialog, { anchor = null, ...options } = {}) {
  const opener = currentOpener(dialog)
  anchorDialog(dialog, null)
  showDialog(dialog)
  if (anchor) anchorDialog(dialog, anchor)
  return registerDialog(dialog, { opener, ...options })
}

export const isDialogOpen = (dialog) => dialog.open && !dialog.hasAttribute("data-closing")

export function showDialog(dialog) {
  if (isDialogOpen(dialog)) return
  dialog.removeAttribute("data-closing")
  if (!dialog.open) dialog.showModal()
  if (dialog.querySelector("[autofocus]")) return
  if (!dialog.hasAttribute("tabindex")) dialog.tabIndex = -1
  dialog.focus({ preventScroll: true })
}

export function closeDialog(dialog, returnValue) {
  if (!dialog.open) return Promise.resolve()
  const closed = new Promise((resolve) => dialog.addEventListener("close", resolve, { once: true }))
  dialog.close(returnValue)
  const exits = dialog.getAnimations().map((animation) => animation.finished)
  return Promise.allSettled([dialog.open ? closed : null, ...exits]).then(() => {})
}

export function anchorDialog(dialog, anchor) {
  delete dialog.dataset.anchored
  for (const name of [
    "--_lc-dialog-top",
    "--_lc-dialog-bottom",
    "--_lc-dialog-right",
    "--lc-dialog-origin",
  ])
    dialog.style.removeProperty(name)
  let bottom = null
  const { side, align } = dialog.dataset
  if (anchor instanceof Element && (side || align)) {
    const box = anchor.getBoundingClientRect()
    if (!box.height || isSheetViewport()) return false
    const width = dialog.offsetWidth
    const placed = position({
      anchor: box,
      width,
      height: dialog.offsetHeight,
      bounds: {
        top: 0,
        left: 0,
        right: document.documentElement.clientWidth,
        bottom: window.innerHeight,
      },
      side: side ?? "bottom",
      align: align ?? "end",
      offset: 8,
      rtl: getComputedStyle(anchor).direction === "rtl",
    })
    const horizontal = { start: "left", end: "right", center: "center" }[align ?? "end"]
    dialog.style.setProperty(
      "--lc-dialog-origin",
      `${placed.side === "bottom" ? "top" : "bottom"} ${horizontal}`,
    )
    anchor = { top: placed.top, right: placed.left + width }
  } else if (anchor instanceof Element) {
    const box = anchor.getBoundingClientRect()
    if (!box.height) return false
    if (box.bottom > window.innerHeight / 2) {
      bottom = Math.max(EDGE, window.innerHeight - box.bottom)
      anchor = { top: null, right: box.right }
    } else {
      anchor = { top: Math.max(EDGE, box.bottom - dialog.offsetHeight), right: box.right }
    }
    dialog.style.setProperty("--lc-dialog-origin", "bottom right")
  }
  if (!anchor || isSheetViewport()) return false

  dialog.dataset.anchored = ""
  if (bottom === null) dialog.style.setProperty("--_lc-dialog-top", `${anchor.top}px`)
  else dialog.style.setProperty("--_lc-dialog-bottom", `${bottom}px`)
  dialog.style.setProperty("--_lc-dialog-right", `max(${EDGE}px, 100% - ${anchor.right}px)`)
  return true
}

export function registerDialog(
  dialog,
  { close, restoreFocus, opener = currentOpener(dialog) } = {},
) {
  const existing = registrations.get(dialog)
  if (existing) {
    if (close) existing.handlers.close = close
    if (restoreFocus) existing.handlers.restoreFocus = restoreFocus
    return existing.unregister
  }

  const handlers = { close: close ?? (() => dialog.close()), restoreFocus }
  const frame = dialog.closest("turbo-frame")
  opener = stepOpener(frame, opener)
  const unregisterOnClose = () => {
    if (!dialog.open) unregister()
  }
  const unregister = () => {
    if (registrations.get(dialog)?.unregister !== unregister) return
    registrations.delete(dialog)
    if (dialog.isConnected || !dialog.open) delete dialog.dataset[MARK]
    dialog.removeEventListener("close", unregisterOnClose)
    unregisterDismissable()
    releaseMorph()
    if (dialog.open && dialog.isConnected) return

    if (!dialog.open && frame) stepOpeners.delete(frame)
    dialog.dispatchEvent(new CustomEvent("lc-dialog:close", { bubbles: true }))
    returnFocus(opener, dialog)
    settleFocus()
  }
  const unregisterDismissable = registerDismissable({
    element: dialog,
    modal: true,
    close: (event) => handlers.close(event),
    restoreFocus: () => handlers.restoreFocus?.(),
    removed: () => unregister(),
  })
  const releaseMorph = keepThroughMorph(dialog, [
    "open",
    "data-lc-dialog",
    "data-closing",
    "data-anchored",
    "style",
  ])

  registrations.set(dialog, { unregister, handlers })
  dialog.dataset[MARK] = ""
  dialog.addEventListener("close", unregisterOnClose)
  dialog.dispatchEvent(new CustomEvent("lc-dialog:open", { bubbles: true }))
  return unregister
}

const stepOpeners = new WeakMap()

function stepOpener(frame, opener) {
  if (!frame) return opener
  if (opener?.isConnected) {
    stepOpeners.set(frame, opener)
    return opener
  }
  const first = stepOpeners.get(frame)
  return first?.isConnected ? first : opener
}
