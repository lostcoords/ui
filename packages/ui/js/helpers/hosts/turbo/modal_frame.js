// Turbo's half of modal_frame: the streams Turbo renders.
import { closeDialog } from "lostcoords/ui/helpers/dialog"
import { current } from "lostcoords/ui/helpers/modal_frame"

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
