// htmx's half of modal_frame: a swap that empties or removes an open dialog that arrived (a save
// that answers into lc_modal_frame with nothing) would cut it and its backdrop off in one frame, so
// the dialog closes through its exit first, and the swap runs after. The swap leaves htmx's list
// of tasks and goes on once the dialogs have closed, as Turbo's stream does in hosts/turbo/modal_frame.
import { closeDialog } from "lostcoords/ui/helpers/dialog"
import { current } from "lostcoords/ui/helpers/modal_frame"

const htmx = globalThis.htmx

const targetOf = ({ target }) =>
  typeof target === "string" ? document.querySelector(target) : target
const empties = ({ swapSpec, fragment }) => {
  const style = typeof swapSpec === "string" ? swapSpec.split(/\s/)[0] : swapSpec?.style
  if (style === "delete") return true
  return (
    (style === "innerHTML" || style === "outerHTML") &&
    !fragment.childElementCount &&
    !fragment.textContent.trim()
  )
}

document.addEventListener("htmx:before:swap", ({ detail: { tasks } }) => {
  for (const task of [...tasks]) {
    const target = targetOf(task)
    if (!target || !empties(task)) continue
    const dialogs = [...current()].filter((dialog) => dialog.open && target.contains(dialog))
    if (!dialogs.length) continue

    tasks.splice(tasks.indexOf(task), 1)
    Promise.all(dialogs.map((dialog) => closeDialog(dialog))).then(() =>
      htmx.swap({
        text: "",
        target,
        swap: typeof task.swapSpec === "string" ? task.swapSpec : task.swapSpec.style,
      }),
    )
  }
})
