// A phone's on-screen keyboard, for a surface fixed to the bottom edge: lc-sheet and lc-snap-sheet
// stand on it, and an app's own bottom bar or sheet can.

// A keyboard on the screen covers at least this much of it. Less is a toolbar settling, or the
// few pixels iOS 26.0 leaves in visualViewport after its keyboard has gone.
const KEYBOARD_MIN = 40

// The box fixed boxes are laid out in. No number says its height everywhere: the root's
// clientHeight leaves out Android's folded toolbar, and innerHeight is the visible part's on iOS
// while the keyboard is up. So a fixed box is asked, and taken away again. Its height is the same
// everywhere, and its edges are not: iOS gives a rectangle from the visible part's top and Android
// from the layout's.
export function fixedBox() {
  const probe = document.createElement("div")
  probe.style.cssText = "position: fixed; inset-block: 0; inline-size: 0; visibility: hidden"
  document.documentElement.append(probe)
  const box = probe.getBoundingClientRect()
  probe.remove()
  return box
}

// A page the browser resized for the keyboard is at least this much shorter than it has been: more
// than any toolbar unfolding takes.
const RESIZED_MIN = 120

// The tallest the page has been at this width, to tell a page the browser made shorter.
let tallest = { width: 0, height: 0 }

const typing = () => {
  const field = document.activeElement
  return (
    Boolean(field) && (field.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(field.tagName))
  )
}

// What the on-screen keyboard does to the screen. iOS and Android show it over the page: the layout
// doesn't resize, so no CSS unit knows it, and only visualViewport says which part is left to see.
// `keyboard` is the height it takes (0 with none), `height` is the height left to see, and
// `covered` is how much of a box fixed to the bottom edge is under it now: all of the keyboard's
// height, or less once the browser has panned the visible part down to show a focused field (iOS
// pans it to the bottom, and then nothing is covered and the top of the screen is out of sight
// instead). A pinch zoom moves that viewport too, and is no keyboard.
//
// Some browsers make the page itself shorter instead (Brave on iOS, interactive-widget=resizes-content),
// in part or in steps as their toolbar folds: then little or nothing is covered, and the keyboard
// is what the page has lost of its tallest while a field has focus. Read as no keyboard, a sheet
// went back and forth between its place over a keyboard and half of the shorter page.
/** @returns {{ keyboard: number, covered: number, height: number }} */
export function keyboardInset() {
  const viewport = window.visualViewport
  const none = { keyboard: 0, covered: 0, height: window.innerHeight }
  if (!viewport || viewport.scale > 1.01) return none

  const width = window.innerWidth ?? 0
  if (tallest.width !== width) tallest = { width, height: 0 }
  tallest.height = Math.max(tallest.height, document.documentElement.clientHeight)
  // The usual answer, with no layout: about the whole page is to be seen.
  if (viewport.height > tallest.height - KEYBOARD_MIN) return none

  const fixed = fixedBox().height
  const lost = typing() ? tallest.height - fixed : 0
  tallest.height = Math.max(tallest.height, fixed)
  const keyboard = Math.round(fixed - viewport.height + (lost >= RESIZED_MIN ? lost : 0))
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
