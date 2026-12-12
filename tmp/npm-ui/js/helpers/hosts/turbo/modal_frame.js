import { closeDialog } from "../../dialog.js"
import { current } from "../../modal_frame.js"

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
