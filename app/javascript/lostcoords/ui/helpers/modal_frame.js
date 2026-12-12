import { Turbo } from "@hotwired/turbo-rails"
import { closeDialog, openDialog } from "lostcoords/ui/helpers/dialog"
import { contextAnchor } from "lostcoords/ui/helpers/dialog_openers"
import { currentOpener } from "lostcoords/ui/helpers/focus"
import { finished } from "lostcoords/ui/helpers/top_layer"

// A dialog that opens as it arrives (lc_dialog open:, lc_sheet open:), in a Turbo frame's answer, a
// stream or a page of its own: what each app did by hand around one. lc-sheet loads this module
// only for such a dialog.
//
// A frame "delivered" a dialog when the dialog is all the frame holds, as in the layout's
// lc_modal_frame: closed, the dialog leaves that frame once its exit has played, and the frame
// forgets its address, so the same link loads it again and Back restores the frame empty. A dialog
// that arrived among a frame's other content stays where it is, for its trigger to open again, as
// does one rendered with keep_in_frame:.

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
  const linked = dialog.closest("turbo-frame")?.hasAttribute("src")
  if (pageUrl && !linked) showAddress(pageUrl)
  openDialog(dialog, { anchor: linked ? contextAnchor(dialog, currentOpener(dialog)) : null })

  // Turbo marks a frame complete a few repaints after it put the dialog in. A visit in between
  // copies the page for Back without the mark, and on Back the copy loads the frame again, which
  // delivers the dialog open again.
  dialog.closest("turbo-frame")?.setAttribute("complete", "")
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
    if (parent.localName === "turbo-frame") return parent
  }
  return null
}

// The frame forgets its address at once, so a press on the same link meanwhile loads it again,
// and empties once the exit has played, unless that press has filled it again.
function leave(dialog, frame) {
  frame?.removeAttribute("src")
  finished(dialog).then(() => {
    arrivals.delete(dialog)
    if (!frame || dialog.open || !frame.contains(dialog)) return
    if (deliveringFrame(dialog) === frame) frame.replaceChildren()
    else dialog.remove()
  })
}

// The dialogs that arrived and are still on the page: one a frame's next step replaced, or a
// visit removed, while it was open is forgotten.
function current() {
  for (const dialog of arrivals.keys()) if (!dialog.isConnected) arrivals.delete(dialog)
  return arrivals.keys()
}

// The address becomes url, and Turbo takes it for the page it has rendered: otherwise the refresh
// after a save is a visit to another address, which replaces the page instead of morphing it and
// drops the toast, the scroll position and anything open.
export function showAddress(url) {
  const location = new URL(url, document.baseURI)
  const { history, view } = Turbo.session
  history.replace(location, history.restorationIdentifier)
  view.lastRenderedLocation = location
}

// A stream that empties or removes an open dialog that arrived (a save that answers with
// `turbo_stream.update "modal"`) would cut it and its backdrop off in one frame: the dialog closes
// through its exit first, and the stream renders after.
document.addEventListener("turbo:before-stream-render", (event) => {
  const stream = event.target
  const action = stream.getAttribute("action")
  const empties =
    action === "remove" || (action === "update" && !stream.templateContent.childElementCount)
  if (!empties) return

  const targets = stream.targetElements
  const dialogs = [...current()].filter(
    (dialog) => dialog.open && targets.some((target) => target.contains(dialog)),
  )
  if (!dialogs.length) return
  const render = event.detail.render
  event.detail.render = async (stream) => {
    await Promise.all(dialogs.map((dialog) => closeDialog(dialog)))
    return render(stream)
  }
})

// A refresh morphs against the server's page, which has the frame empty: the frame that delivered
// an open or leaving dialog stays as it is, and so does a dialog that arrived elsewhere, until it
// has closed and played its exit.
document.addEventListener("turbo:before-morph-element", (event) => {
  const { target } = event
  for (const dialog of current()) {
    if (target === arrivals.get(dialog) || (target === dialog && !event.detail.newElement)) {
      event.preventDefault()
      return
    }
  }
})
