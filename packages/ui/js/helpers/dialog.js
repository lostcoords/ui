import { MODAL_LAYER, registerDismissable } from "lostcoords/ui/helpers/dismiss_stack"
import {
  currentOpener,
  returnFocus,
  settleFocus,
  watchDialogFocusReturn,
} from "lostcoords/ui/helpers/focus"
import { host } from "lostcoords/ui/helpers/host"
import { position } from "lostcoords/ui/helpers/place"
import { isSheetViewport } from "lostcoords/ui/helpers/viewport"

const registrations = new WeakMap()
const EDGE = 16

// A host snapshots a page for Back with its open dialogs, and restoring one brings back the open
// attribute but not the top layer: the dialog shows inline, with no backdrop, focus trap or
// Escape. A dialog registered when the snapshot was taken is marked, so it comes back closed.
const MARK = "lcDialog"
document.addEventListener("lc:leave", ({ detail: { incoming } }) => {
  for (const dialog of incoming?.querySelectorAll("dialog[data-lc-dialog]") ?? []) {
    dialog.removeAttribute("open")
    dialog.removeAttribute("data-closing")
    dialog.removeAttribute(MODAL_LAYER)
    delete dialog.dataset[MARK]
  }
})

// The way to open a dialog: it notes what opened it, shows it and joins it to the dismiss stack.
// anchor: opens a context dialog beside that element from the sm breakpoint up (on phones it is a
// sheet). close and restoreFocus are registerDialog's. Returns the function that unregisters it.
/**
 * @param {HTMLDialogElement} dialog
 * @param {{ anchor?: Element | { top: number, right: number } | null, close?: () => void, restoreFocus?: ((opener: Element | null) => void) | boolean | null, opener?: Element | null }} [options]
 * @returns {() => void}
 */
export function openDialog(dialog, { anchor = null, ...options } = {}) {
  const opener = currentOpener(dialog)
  anchorDialog(dialog, null)
  showDialog(dialog)
  if (anchor) anchorDialog(dialog, anchor)
  return registerDialog(dialog, { opener, ...options })
}

// Open, and not playing its exit: one Safari or Firefox holds open in its closed pose for its exit
// ([data-closing], helpers/top_layer) is gone as far as a person can tell, and showDialog opens it
// again.
export const isDialogOpen = (dialog) => dialog.open && !dialog.hasAttribute("data-closing")

// Shows a modal <dialog> with focus on the dialog itself rather than its first control: a close
// button would draw the focus ring after a tap that focused nothing, and a first field would raise
// a phone's keyboard. A control marked autofocus still takes focus, and Tab reaches every control.
// A dialog playing its exit calls it off and comes back from where it was.
/** @param {HTMLDialogElement} dialog */
export function showDialog(dialog) {
  if (isDialogOpen(dialog)) return
  dialog.removeAttribute("data-closing")
  if (!dialog.open) dialog.showModal()
  if (dialog.querySelector("[autofocus]")) return
  if (!dialog.hasAttribute("tabindex")) dialog.tabIndex = -1
  dialog.focus({ preventScroll: true })
}

// Closes a dialog and settles once it has left: closed, with its exit transition over. Where the
// browser can't transition a closing dialog (Safari), lc-sheet holds it open for its exit and closes
// it when that ends, so code that clears up after a dialog waits for this, not for close().
/**
 * @param {HTMLDialogElement} dialog
 * @param {string} [returnValue]
 * @returns {Promise<void>}
 */
export function closeDialog(dialog, returnValue) {
  if (!dialog.open) return Promise.resolve()
  const closed = new Promise((resolve) => dialog.addEventListener("close", resolve, { once: true }))
  dialog.close(returnValue)
  const exits = dialog.getAnimations().map((animation) => animation.finished)
  return Promise.allSettled([dialog.open ? closed : null, ...exits]).then(() => {})
}

// Puts an open dialog beside anchor from the sm breakpoint up: its bottom end corner at the
// anchor's. An anchor in the lower half of the screen holds the dialog by its bottom edge, so a
// dialog whose content arrives after it opens (a Turbo frame) grows upward, away from the screen's
// edge. anchor is an element, or { top, right } in viewport pixels; null puts the dialog back in
// the centre. A dialog with data-side or data-align (lc_dialog side: and align:) is placed as a
// popover is, by helpers/place: below or above the anchor, lined up along its edge, flipped where
// there is no room. Returns whether the dialog is anchored.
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
  // 100% is the width a fixed box is placed in, which is the window less a classic scrollbar's
  // gutter (Windows, Linux). No width JS can read is that one while a modal dialog locks the page:
  // window.innerWidth and the root's clientWidth both count the gutter then.
  dialog.style.setProperty("--_lc-dialog-right", `max(${EDGE}px, 100% - ${anchor.right}px)`)
  return true
}

// The low-level half of openDialog, for a dialog something else shows, such as a Turbo frame's
// response: it joins an open <dialog> to the dismiss stack. Escape, Back, the backdrop, a swipe and
// a close button call close, which may return false to keep it open, such as while it asks
// whether to discard changes; restoreFocus runs after such a close. The dialog dispatches
// lc-dialog:open now and lc-dialog:close once it has closed. Calling it again for an open dialog
// returns its registration, and a close or restoreFocus given then replaces the one it had: a
// form's own close, registered as it connects, wins over the kit's for a dialog that opened as it
// arrived. The registration ends when the dialog closes or leaves the page.
/**
 * @param {HTMLDialogElement} dialog
 * @param {{ close?: () => void, restoreFocus?: ((opener: Element | null) => void) | boolean | null, opener?: Element | null }} [options]
 * @returns {() => void}
 */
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
  const stopWatchingFocus = watchDialogFocusReturn(dialog)
  const frame = dialog.closest("turbo-frame")
  opener = stepOpener(frame, opener)
  // A dialog closed and shown again in the same task fires close while it is already open again.
  const unregisterOnClose = () => {
    if (!dialog.open) unregister()
  }
  // A closed dialog has handed focus back to what had it before it opened, if anything had. A
  // caller that removes the dialog as it closes unregisters before the close event arrives, so
  // focus settles here and not in that event.
  const unregister = () => {
    if (registrations.get(dialog)?.unregister !== unregister) return
    registrations.delete(dialog)
    // Turbo clones the page for Back a tick after it has put the next page in, so a dialog the
    // visit removed while open keeps its mark for the snapshot.
    if (dialog.isConnected || !dialog.open) delete dialog.dataset[MARK]
    dialog.removeEventListener("close", unregisterOnClose)
    stopWatchingFocus()
    unregisterDismissable()
    releaseMorph()
    if (dialog.open && dialog.isConnected) return

    // One removed while open may be a step the next has replaced: its frame keeps the opener.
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
  // A refresh morphs against server HTML, which renders the dialog closed and unmarked.
  const releaseMorph = host.keep(dialog, [
    "open",
    "data-lc-dialog",
    "data-closing",
    MODAL_LAYER,
    "data-anchored",
    "style",
  ])

  registrations.set(dialog, { unregister, handlers })
  dialog.dataset[MARK] = ""
  dialog.addEventListener("close", unregisterOnClose)
  dialog.dispatchEvent(new CustomEvent("lc-dialog:open", { bubbles: true }))
  return unregister
}

// A frame's answer can replace its dialog with the next step of the same task (signing in: the
// email, then the code), and the next step opens from a button inside the step it replaced, which
// has left the page. Each step hands focus back to what opened the first, while that is still on
// the page; the frame forgets it once its dialog closes.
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
