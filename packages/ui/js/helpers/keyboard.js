import { isTextEntry } from "lostcoords/ui/helpers/roving_focus"

// The keyboard takes at least this much of the screen.
const KEYBOARD = 150
const WATCH = 250

// Marks the page (html[data-lc-keyboard-open]) while the on-screen keyboard is open, which hides
// the dock and a docked nav list, so nothing floats over the field being typed in. A host hides its
// own bottom chrome with the same mark. Every dock on the page shares one watch: watchKeyboard()
// starts it, and the function it returns stops it once the last caller lets go.
//
// Focus alone doesn't say the keyboard is up: swiping it away leaves the field focused and fires
// no focusout, and a hardware keyboard opens nothing. So focus on a text field only starts the
// watch, and the visual viewport is the truth: the keyboard is open while a text field has focus
// and the visual viewport is that much shorter than the layout viewport. While the mark is set it
// is measured again on a timer, since no event is sure to come when the keyboard goes.
//
// This relies on the keyboard shrinking only the visual viewport, the default in every engine.
// interactive-widget=resizes-content, or navigator.virtualKeyboard.overlaysContent, would leave
// the measured inset at zero.
let watchers = 0
let timer = null

function reconcile() {
  const typing = isTextEntry(document.activeElement)
  const inset = window.innerHeight - (window.visualViewport?.height ?? window.innerHeight)
  mark(typing && inset > KEYBOARD)
}

function mark(open) {
  document.documentElement.toggleAttribute("data-lc-keyboard-open", open)
  if (open) timer ||= setInterval(reconcile, WATCH)
  else timer = clearInterval(timer)
}

function focused(event) {
  if (isTextEntry(event.target)) reconcile()
}

// The keyboard is still on its way out when focus leaves.
function blurred() {
  setTimeout(reconcile, 100)
}

export function watchKeyboard() {
  if (watchers++ === 0) {
    document.addEventListener("focusin", focused)
    document.addEventListener("focusout", blurred)
    window.visualViewport?.addEventListener("resize", reconcile)
  }
  reconcile()

  let released = false
  return () => {
    if (released) return
    released = true
    if (--watchers > 0) return
    document.removeEventListener("focusin", focused)
    document.removeEventListener("focusout", blurred)
    window.visualViewport?.removeEventListener("resize", reconcile)
    mark(false)
  }
}
