import { watchKeyboard } from "lostcoords/ui/helpers/keyboard"

// Marks the page (html[data-lc-keyboard-open]) while the on-screen keyboard is open, which hides the
// dock and a docked nav list (and an app's own bottom bar) so nothing floats over the field being
// typed in. Every caller shares one watch; the function returned lets go, and the last to let go
// stops it and clears the mark. Its own module, so the panels that read helpers/keyboard don't
// carry it.
let marking = 0
let stopMarking = null

/** @returns {() => void} */
export function watchKeyboardOpen() {
  if (marking++ === 0) {
    stopMarking = watchKeyboard(({ keyboard }) =>
      document.documentElement.toggleAttribute("data-lc-keyboard-open", keyboard > 0),
    )
  }
  let released = false
  return () => {
    if (released) return
    released = true
    if (--marking > 0) return
    stopMarking()
    stopMarking = null
    document.documentElement.removeAttribute("data-lc-keyboard-open")
  }
}
