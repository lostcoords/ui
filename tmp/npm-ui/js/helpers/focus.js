import { host } from "./host.js"
import { isTextEntry } from "./roving_focus.js"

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

export function currentOpener(overlay) {
  const active = document.activeElement
  const press = pressed && !overlay.contains(pressed) ? pressed : null
  if (press && (!active || active === document.body || active.contains(press))) return press
  if (active && active !== document.body && !overlay.contains(active)) return active
  return press
}

export function returnFocus(opener, overlay) {
  const active = document.activeElement
  const lost =
    !active ||
    active === document.body ||
    overlay.contains(active) ||
    (opener && active !== opener && active.contains(opener))
  if (lost && opener?.isConnected && opener.getClientRects().length > 0)
    opener.focus({ preventScroll: true })
}

export function settleFocus() {
  const element = document.activeElement
  if (byKeyboard || !element || element === document.body || isTextEntry(element)) return

  const release = host.keep(element, [QUIET])
  element.setAttribute(QUIET, "")
  element.addEventListener(
    "blur",
    () => {
      element.removeAttribute(QUIET)
      release()
    },
    { once: true },
  )
}
