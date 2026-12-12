import { whenPresent } from "./arrival.js"
import { arrivedBy } from "./features.js"


const SELECTOR = "[data-lc-autofocus]"
const FIELD = "input, textarea, select, [contenteditable]:not([contenteditable='false'])"
const BROWSER = ["navigate", "reload", "back_forward"]

const focused = new WeakSet()
let delegated = false

export function delegateAutofocus() {
  if (delegated) return
  delegated = true
  whenPresent(SELECTOR, [], focus)
}

function focus(element) {
  if (focused.has(element)) return
  focused.add(element)
  if (matchMedia("(pointer: coarse)").matches) return
  if (element.dataset.lcAutofocus === "initial" && !BROWSER.includes(arrivedBy())) return
  if (document.activeElement?.matches(FIELD) && document.activeElement !== element) return
  element.focus()
}
