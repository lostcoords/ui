import { isDialogOpen, openDialog } from "lostcoords/ui/helpers/dialog"
import { isDisabled } from "lostcoords/ui/helpers/disabled"

// Every dialog the kit renders opens and closes from the page, with one click listener on the
// document, which `import "lostcoords/ui"` starts once such markup is on the page
// (helpers/features):
// - an element with data-lc-dialog-open="<id>" opens dialog#<id>, as popovertarget opens a popover:
//   its own trigger, a menu option, a button anywhere on the page, a link in a toast. A context or
//   anchored dialog (data-lc-dialog-context) opens beside it. A Turbo frame in the dialog with
//   data-lc-dialog-src loads that address as it opens, and again on every open, so what it shows
//   is never staler than the page that opened it;
// - an element with data-lc-dialog-close inside a dialog asks it to close, as Escape does, so the
//   close it was registered with decides (a form asking whether to discard its changes). On a form,
//   the dialog closes once Turbo has submitted the form and the server took it;
// - an element with data-lc-dialog-close="render", that a Turbo Stream or a frame brings into a
//   dialog, closes that dialog as it arrives and removes itself: the server saying "done in here".
export function delegateDialogs() {
  document.addEventListener("click", pressed)
  document.addEventListener("turbo:submit-end", submitted)
  document.addEventListener("turbo:before-stream-render", ({ detail }) => {
    const render = detail.render
    detail.render = async (stream) => {
      await render(stream)
      closeRendered()
    }
  })
  document.addEventListener("turbo:frame-render", closeRendered)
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

function submitted({ target, detail }) {
  if (detail.success && target.matches("form[data-lc-dialog-close]"))
    target.closest("dialog")?.close()
}

// lc-sheet's requestClose plays the exit; a dialog of the page's own may predate the method.
function requestClose(dialog) {
  if (!dialog?.open) return
  if (dialog.requestClose) return dialog.requestClose()
  if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close()
}

// Where a context dialog (data-lc-dialog-context) opens: beside opener, the control that opened it,
// unless that is going from the screen (an option in a menu or popover, which closes as the dialog
// opens): then beside the dialog's own trigger, the opener that controls it, if it shows. null for
// any other dialog, or with nothing to stand beside.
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

// From its first address each time, even after a link inside it moved it on.
function loadFrames(dialog) {
  for (const frame of dialog.querySelectorAll("turbo-frame[data-lc-dialog-src]")) {
    const url = new URL(frame.dataset.lcDialogSrc, document.baseURI).href
    if (frame.src && new URL(frame.src, document.baseURI).href === url) frame.reload()
    else frame.src = url
  }
}
