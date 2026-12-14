// A phone's on-screen keyboard, for a surface fixed to the bottom edge: lc-sheet and lc-snap-sheet
// stand on it, and an app's own bottom bar or sheet can.

// A keyboard on the screen covers at least this much of it. Less is a toolbar settling, or the
// few pixels iOS 26.0 leaves in visualViewport after its keyboard has gone.
const KEYBOARD_MIN = 40

// The height fixed boxes are laid out in. No number says it everywhere: the root's clientHeight
// leaves out Android's folded toolbar, and innerHeight is the visible part's on iOS while the
// keyboard is up. So a fixed box is asked, and taken away again. Its height and not its edges: iOS
// gives a rectangle from the visible part's top and Android from the layout's.
function fixedHeight() {
  const probe = document.createElement("div")
  probe.style.cssText = "position: fixed; inset-block: 0; inline-size: 0; visibility: hidden"
  document.documentElement.append(probe)
  const { height } = probe.getBoundingClientRect()
  probe.remove()
  return height
}

// What the on-screen keyboard does to the screen. iOS and Android show it over the page: the layout
// doesn't resize, so no CSS unit knows it, and only visualViewport says which part is left to see.
// `keyboard` is the height it takes (0 with none), `height` is the height left to see, and
// `covered` is how much of a box fixed to the bottom edge is under it now: all of the keyboard's
// height, or less once the browser has panned the visible part down to show a focused field (iOS
// pans it to the bottom, and then nothing is covered and the top of the screen is out of sight
// instead). A pinch zoom moves that viewport too, and is no keyboard.
/** @returns {{ keyboard: number, covered: number, height: number }} */
export function keyboardInset() {
  const viewport = window.visualViewport
  const none = { keyboard: 0, covered: 0, height: window.innerHeight }
  // The usual answer, with no layout: about the whole window is to be seen, or the page is zoomed.
  const about = document.documentElement.clientHeight - KEYBOARD_MIN
  if (!viewport || viewport.scale > 1.01 || viewport.height > about) return none

  const fixed = fixedHeight()
  const keyboard = Math.round(fixed - viewport.height)
  if (keyboard < KEYBOARD_MIN) return none
  const covered = Math.max(0, Math.round(fixed - viewport.offsetTop - viewport.height))
  return { keyboard, covered, height: Math.round(viewport.height) }
}

// Calls back with keyboardInset() whenever it or the window's size changes (the keyboard rising or
// leaving, the visible part panning under it, a rotation, a toolbar folding), once a frame at most.
// Returns the function that stops it.
/**
 * @param {(inset: { keyboard: number, covered: number, height: number }) => void} callback
 * @returns {() => void}
 */
export function watchKeyboard(callback) {
  const viewport = window.visualViewport
  let frame = 0
  let last = ""
  const read = () => {
    frame = 0
    const inset = keyboardInset()
    // The width too: a window dragged across a breakpoint changes what a surface is.
    const key = `${inset.covered} ${inset.height} ${window.innerWidth}`
    if (key === last) return
    last = key
    callback(inset)
  }
  const schedule = () => {
    frame ||= requestAnimationFrame(read)
  }
  viewport?.addEventListener("resize", schedule)
  // exception: the visible part's scroll is the only word of it panning under the keyboard, and no
  // observer watches it. It reads once a frame, with no layout while there is no keyboard.
  viewport?.addEventListener("scroll", schedule)
  window.addEventListener("resize", schedule)
  return () => {
    cancelAnimationFrame(frame)
    viewport?.removeEventListener("resize", schedule)
    viewport?.removeEventListener("scroll", schedule)
    window.removeEventListener("resize", schedule)
  }
}

// Marks the page (html[data-lc-keyboard-open]) while the on-screen keyboard is open, which hides the
// dock and a docked nav list (and an app's own bottom bar) so nothing floats over the field being
// typed in. Every caller shares one watch; the function returned lets go, and the last to let go
// stops it and clears the mark.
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

// The focused field keeps this much clear of its scroller's edges and bars.
const REVEAL_MARGIN = 12

// Scrolls scroller so field is clear of its top and bottom edges, and of `top` and `bottom` pixels
// of bars stuck to them, by that scroller's own scrolling alone: scrollIntoView would pan the
// screen under the keyboard too.
export function scrollClear(scroller, field, { top = 0, bottom = 0 } = {}) {
  const [box, at] = [scroller.getBoundingClientRect(), field.getBoundingClientRect()]
  const above = at.top - (box.top + top + REVEAL_MARGIN)
  const below = at.bottom - (box.bottom - bottom - REVEAL_MARGIN)
  if (below > 0) scroller.scrollTop += Math.min(below, Math.max(0, above))
  else if (above < 0) scroller.scrollTop += above
}
