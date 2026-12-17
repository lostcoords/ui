import { host } from "lostcoords/ui/helpers/host"
import { isTextEntry } from "lostcoords/ui/helpers/roving_focus"

// Browsers show the focus ring on anything focused after a key press, and Escape, Enter in a
// field and typing are key presses: a dialog opened with the mouse and closed with Escape hands
// focus back to its opener with a ring nobody asked for. Only moving focus by key counts here.
const MOVES = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"])
const QUIET = "data-lc-focus-quiet"
const CONTROL = "a[href], button, summary, [tabindex]"
let byKeyboard = false
let pressed = null

document.addEventListener(
  "keydown",
  (event) => {
    pressed = null
    if (event.key === "Tab" || (MOVES.has(event.key) && !isTextEntry(event.target)))
      byKeyboard = true
  },
  true,
)
document.addEventListener(
  "pointerdown",
  (event) => {
    byKeyboard = false
    pressed = event.target.closest?.(CONTROL) ?? null
  },
  true,
)

// What opened whatever is opening now: the control just pressed, or the element with focus.
// Safari on a Mac doesn't focus a button or link on click: focus stays on the body, or goes to the
// nearest focusable ancestor, such as a <main tabindex="-1">. So a pressed control wins over an
// ancestor of it that has focus, and there the browser has nothing right to hand focus back to
// when a dialog closes.
export function currentOpener(overlay) {
  const active = document.activeElement
  const press = pressed && !overlay.contains(pressed) ? pressed : null
  if (press && (!active || active === document.body || active.contains(press))) return press
  if (active && active !== document.body && !overlay.contains(active)) return active
  return press
}

// Focus goes back to opener when closing overlay left it nowhere: on the body, still inside, or on
// an ancestor of the opener.
export function returnFocus(opener, overlay) {
  const active = document.activeElement
  const lost =
    !active ||
    active === document.body ||
    overlay.contains(active) ||
    (opener && active !== opener && active.contains(opener))
  if (lost && opener?.isConnected && opener.getClientRects().length > 0) focusOnReturn(opener)
}

// A native dialog restores focus synchronously, before its queued close event.
// Observe it in capture so the returning outline is quiet before the browser can paint it.
export function watchDialogFocusReturn(dialog) {
  const returned = (event) => {
    if (dialog.open || dialog.contains(event.target)) return
    stop()
    settleFocus()
  }
  const stop = () => document.removeEventListener("focus", returned, true)
  document.addEventListener("focus", returned, true)
  return stop
}

// For overlays that hand focus back themselves, mark the target before focusing it.
export function focusOnReturn(element) {
  if (!element) return
  const release = quietFocus(element)
  element.focus({ preventScroll: true })
  if (document.activeElement !== element) release?.()
}

// Call after focus has come back from a closed dialog, menu or panel. Unless the person is moving
// focus by keyboard, the element that has it keeps it without the ring until focus moves on.
// A text field always shows its ring, as it does on a click.
export function settleFocus() {
  quietFocus(document.activeElement)
}

function quietFocus(element) {
  if (
    byKeyboard ||
    !element ||
    element === document.body ||
    isTextEntry(element) ||
    element.hasAttribute(QUIET)
  )
    return

  // A same-URL refresh morphs the page against server HTML, which never carries the mark.
  const release = host.keep(element, [QUIET])
  const clear = () => {
    element.removeEventListener("blur", clear)
    element.removeAttribute(QUIET)
    release()
  }
  element.setAttribute(QUIET, "")
  element.addEventListener("blur", clear, { once: true })
  return clear
}
