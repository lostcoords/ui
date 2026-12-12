import { whenPresent } from "lostcoords/ui/helpers/arrival"
import { arrivedBy } from "lostcoords/ui/helpers/features"

// Focus on load, in place of the autofocus attribute, which opens a phone's keyboard on every
// page: an element with data-lc-autofocus (lc_input and lc_textarea's focus_on_load:) takes focus
// as it arrives, but not on a device whose main pointer is coarse (a finger), where the keyboard
// would cover the page before it has been read. With data-lc-autofocus="initial" it takes focus
// only when the browser loaded the page (a visit, a reload), not for a Turbo visit, a frame or a
// stream. Nothing is taken from a person who has already focused a field. `import "lostcoords/ui"`
// loads this and calls delegateAutofocus; calling it again does nothing.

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
