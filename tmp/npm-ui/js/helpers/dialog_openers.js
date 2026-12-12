import { isDialogOpen, openDialog } from "./dialog.js"
import { isDisabled } from "./disabled.js"

export function delegateDialogs() {
  document.addEventListener("click", pressed)
  document.addEventListener("lc:arrive", ({ detail: { kind } }) => {
    if (kind === "stream" || kind === "frame") closeRendered()
  })
}

function closeRendered() {
  for (const marker of document.querySelectorAll('dialog [data-lc-dialog-close="render"]')) {
    const dialog = marker.closest("dialog")
    marker.remove()
    if (dialog.open) dialog.close()
  }
}

function pressed(event) {
  if (event.defaultPrevented) return
  const opener = event.target.closest?.("[data-lc-dialog-open]")
  const closer = event.target.closest?.("[data-lc-dialog-close]:not(form)")
  if (opener) {
    const dialog = document.getElementById(opener.getAttribute("data-lc-dialog-open"))
    if (!(dialog instanceof HTMLDialogElement) || isDisabled(opener)) return
    event.preventDefault()
    if (!isDialogOpen(dialog)) loadFrames(dialog)
    openDialog(dialog, { anchor: contextAnchor(dialog, opener) })
  } else if (closer && !isDisabled(closer)) {
    requestClose(closer.closest("dialog"))
  }
}

export function submitted(form, success) {
  if (success && form.matches("form[data-lc-dialog-close]")) form.closest("dialog")?.close()
}

function requestClose(dialog) {
  if (!dialog?.open) return
  if (dialog.requestClose) return dialog.requestClose()
  if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close()
}

export function contextAnchor(dialog, opener) {
  if (!dialog.hasAttribute("data-lc-dialog-context")) return null
  const placeable = (element) =>
    element.getClientRects().length > 0 &&
    !element.closest('[data-slot="menu"], [data-slot="popover"]')
  if (opener && placeable(opener)) return opener
  const id = CSS.escape(dialog.id)
  const own = document.querySelectorAll(`[data-lc-dialog-open="${id}"][aria-controls="${id}"]`)
  return [...own].find(placeable) ?? null
}

function loadFrames(dialog) {
  for (const frame of dialog.querySelectorAll("turbo-frame[data-lc-dialog-src]")) {
    const url = new URL(frame.dataset.lcDialogSrc, document.baseURI).href
    if (frame.src && new URL(frame.src, document.baseURI).href === url) frame.reload()
    else frame.src = url
  }
}
