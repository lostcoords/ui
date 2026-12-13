import { openDialog } from "lostcoords/ui/helpers/dialog"
import { contextAnchor } from "lostcoords/ui/helpers/dialog_openers"
import { currentOpener } from "lostcoords/ui/helpers/focus"
import { host } from "lostcoords/ui/helpers/host"
import { finished } from "lostcoords/ui/helpers/top_layer"

// A dialog that opens as it arrives (lc_dialog open:, lc_sheet open:), in a Turbo frame's answer or an
// htmx swap into lc_modal_frame, a stream or a page of its own: what each app did by hand around one. lc-sheet loads this module
// only for such a dialog.
//
// A frame "delivered" a dialog when the dialog is all the frame holds, as in the layout's
// lc_modal_frame: closed, the dialog leaves that frame once its exit has played, and the frame
// forgets its address, so the same link loads it again and Back restores the frame empty. A dialog
// that arrived among a frame's other content stays where it is, for its trigger to open again, as
// does one rendered with keep_in_frame:.

// The frame a dialog arrives in: Turbo's, or an htmx swap's target, which the htmx half marks as
// loaded by a link (data-lc-linked) as Turbo's src is.
const FRAME = "turbo-frame, [data-lc-modal-frame]"
const LINKED = "data-lc-linked"
const linked = (frame) => frame?.hasAttribute("src") || frame?.hasAttribute(LINKED)

// Each dialog that arrived open, with the frame that delivered it, if one did, while it is open or
// on its way out.
const arrivals = new Map()

// Opens dialog as it arrives, or registers it if an app's controller has shown it already.
// pageUrl: the address of the page behind the dialog, which the page takes when the dialog came
// with a visit of its own address; a frame a link loaded (it has a src) leaves the address as it
// is. keep: it stays in its frame when it closes. A context dialog in a frame a link loaded opens
// beside that link, as one the link opened by its id would.
export function arriveDialog(dialog, { pageUrl = "", keep = false } = {}) {
  if (!dialog.isConnected) return
  const loaded = linked(dialog.closest(FRAME))
  if (pageUrl && !loaded) showAddress(pageUrl)
  openDialog(dialog, { anchor: loaded ? contextAnchor(dialog, currentOpener(dialog)) : null })

  // Turbo marks a frame complete a few repaints after it put the dialog in. A visit in between
  // copies the page for Back without the mark, and on Back the copy loads the frame again, which
  // delivers the dialog open again.
  dialog.closest(FRAME)?.setAttribute("complete", "")
  const frame = keep ? null : deliveringFrame(dialog)
  arrivals.set(dialog, frame)
  const left = () => {
    if (dialog.open) return
    dialog.removeEventListener("close", left)
    leave(dialog, frame)
  }
  dialog.addEventListener("close", left)
}

// The frame that holds dialog and nothing else, through wrappers that hold nothing else either.
function deliveringFrame(dialog) {
  for (let node = dialog; node.parentElement; node = node.parentElement) {
    const parent = node.parentElement
    if (parent.childElementCount !== 1) return null
    if (parent.matches(FRAME)) return parent
  }
  return null
}

// The frame forgets its address at once, so a press on the same link meanwhile loads it again,
// and empties once the exit has played, unless that press has filled it again.
function leave(dialog, frame) {
  frame?.removeAttribute("src")
  frame?.removeAttribute(LINKED)
  finished(dialog).then(() => {
    arrivals.delete(dialog)
    if (!frame || dialog.open || !frame.contains(dialog)) return
    if (deliveringFrame(dialog) === frame) frame.replaceChildren()
    else dialog.remove()
  })
}

// The dialogs that arrived and are still on the page: one a frame's next step replaced, or a
// visit removed, while it was open is forgotten.
export function current() {
  for (const dialog of arrivals.keys()) if (!dialog.isConnected) arrivals.delete(dialog)
  return arrivals.keys()
}

// The address becomes url, and the host takes it for the page it has rendered: otherwise the
// refresh after a save is a visit to another address, which replaces the page instead of morphing
// it and drops the toast, the scroll position and anything open.
export const showAddress = (url) => host.address(url)

// An app's controller may import this without the feature list's help: the host's half comes with it.
// A dialog opens only once `ready` has resolved: a stream that emptied one opened before the half
// loaded would be rendered at once, instead of held back until the dialog's exit had played.
export const ready = host.adapter("lostcoords/ui/helpers/modal_frame")

// A refresh morphs against the server's page, which has the frame empty: the frame that delivered
// an open or leaving dialog stays as it is, and so does a dialog that arrived elsewhere, until it
// has closed and played its exit.
const held = (element) =>
  [...current()].some((dialog) => element === dialog || element === arrivals.get(dialog))
host.watch(held)
document.addEventListener("lc:leave", (event) => {
  const { kind, target, incoming } = event.detail
  if (kind !== "morph") return
  for (const dialog of current()) {
    if (target === arrivals.get(dialog) || (target === dialog && !incoming)) {
      event.preventDefault()
      return
    }
  }
})
