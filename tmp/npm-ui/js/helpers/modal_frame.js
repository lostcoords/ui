import { openDialog } from "./dialog.js"
import { contextAnchor } from "./dialog_openers.js"
import { currentOpener } from "./focus.js"
import { host } from "./host.js"
import { finished } from "./top_layer.js"


const arrivals = new Map()

export function arriveDialog(dialog, { pageUrl = "", keep = false } = {}) {
  if (!dialog.isConnected) return
  const linked = dialog.closest("turbo-frame")?.hasAttribute("src")
  if (pageUrl && !linked) showAddress(pageUrl)
  openDialog(dialog, { anchor: linked ? contextAnchor(dialog, currentOpener(dialog)) : null })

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

function deliveringFrame(dialog) {
  for (let node = dialog; node.parentElement; node = node.parentElement) {
    const parent = node.parentElement
    if (parent.childElementCount !== 1) return null
    if (parent.localName === "turbo-frame") return parent
  }
  return null
}

function leave(dialog, frame) {
  frame?.removeAttribute("src")
  finished(dialog).then(() => {
    arrivals.delete(dialog)
    if (!frame || dialog.open || !frame.contains(dialog)) return
    if (deliveringFrame(dialog) === frame) frame.replaceChildren()
    else dialog.remove()
  })
}

export function current() {
  for (const dialog of arrivals.keys()) if (!dialog.isConnected) arrivals.delete(dialog)
  return arrivals.keys()
}

export const showAddress = (url) => host.address(url)

host.adapter("./modal_frame.js")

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
