// A focused field kept in sight inside a surface that scrolls, such as a sheet over the on-screen
// keyboard: lc-sheet and lc-snap-sheet scroll theirs with these.
import { fixedBox } from "lostcoords/ui/helpers/keyboard"

// The fields that raise the on-screen keyboard.
export const TYPED =
  "textarea, [contenteditable]:not([contenteditable=false]), input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=reset], [type=range], [type=file], [type=color], [type=image], [type=hidden])"

// Focus during the tap, before WebKit pans to the field. Leave the native
// click and caret placement alone. An actual scroll is never a tap.
export function focusTappedField(event, pressed = undefined) {
  const field = event.target.closest("label")?.control ?? event.target
  if (
    !event.cancelable ||
    event.defaultPrevented ||
    !field.matches(TYPED) ||
    field.matches(":focus")
  )
    return
  pressed?.({ target: field, clientY: event.changedTouches[0].clientY })
  field.focus({ preventScroll: true })
}

// Fixed positioning and transforms use layout coordinates. Safari's DOM
// rects already include the pan, so measure both edges in the same space.
export function layoutBottom(sheet) {
  return sheet.getBoundingClientRect().bottom - fixedBox().top
}

// The focused field keeps this much clear of its scroller's edges and bars.
const REVEAL_MARGIN = 12

// The box that comes clear with a focused field: the field with its labels, and its hint and error
// where it is in a field group, so the visitor reads what they are typing into.
function around(field) {
  const parts = [field, ...(field.labels ?? []), field.closest?.('[data-slot="field"]')]
  const boxes = parts.filter(Boolean).map((part) => part.getBoundingClientRect())
  return {
    top: Math.min(...boxes.map((box) => box.top)),
    bottom: Math.max(...boxes.map((box) => box.bottom)),
  }
}

// A field taller than the room keeps this much of itself clear: a line and the space around it.
const LINE = 48

// Scrolls scroller so field, with its label, is clear of its top and bottom edges, and of `top` and
// `bottom` pixels of bars stuck to them, by that scroller's own scrolling alone: scrollIntoView
// would pan the screen under the keyboard too. It scrolls no further than that takes, so a field
// in the clear stays where it is. A group taller than the room keeps the field itself clear. A
// field taller than the room (a long textarea) keeps one line: the one `line` pixels down it,
// where the visitor pressed, or else its first, which brings the label with it when both fit.
// With `middle`, a height in the window, the field's middle goes there as far as that keeps it
// clear (see visibleMiddle).
export function scrollClear(
  scroller,
  field,
  { top = 0, bottom = 0, limit = Infinity, middle, line, smooth = false } = {},
) {
  const [box, at, group] = [
    scroller.getBoundingClientRect(),
    field.getBoundingClientRect(),
    around(field),
  ]
  const first = box.top + top + REVEAL_MARGIN
  const last = Math.min(box.bottom - bottom, limit) - REVEAL_MARGIN
  const fits = (part) => part.bottom - part.top <= last - first
  const clear = [group, at].find(fits) ?? lineOf(at, group, line, first, last)
  const [above, below] = [clear.top - first, clear.bottom - last]
  if (middle !== undefined && fits(at)) {
    const centred = (at.top + at.bottom) / 2 - middle
    scroller.scrollTop += Math.max(Math.min(centred, above), Math.min(below, above))
    return
  }
  const delta = below > 0 ? Math.min(below, Math.max(0, above)) : Math.min(0, above)
  if (!delta) return
  // A new keyboard frame replaces the target. WebKit adds scrollBy to
  // the pending smooth destination even though delta is measured from here.
  if (smooth) scroller.scrollTo({ top: scroller.scrollTop + delta, behavior: "smooth" })
  else scroller.scrollTop += delta
}

// The line of a tall field to keep between first and last. One out of sight comes in from the
// label down when it is the field's first and both fit.
function lineOf(at, group, line = 0, first, last) {
  const height = Math.min(LINE, last - first)
  const top = Math.min(Math.max(at.top, at.top + line - height / 2), at.bottom - height)
  const bottom = top + height
  const seen = top >= first && bottom <= last
  return {
    top: !seen && top === at.top && bottom - group.top <= last - first ? group.top : top,
    bottom,
  }
}

// The middle of what the keyboard leaves to see, as getBoundingClientRect measures it: where
// Safari's previous and next arrows pan the screen to put the field they focus. A surface that has
// the field there already is left where it is (lc-sheet's handOn). The visible part's top is the
// layout's less its pan, and iOS measures from there already (fixedBox).
export function visibleMiddle() {
  const viewport = window.visualViewport
  return fixedBox().top + viewport.offsetTop + viewport.height / 2
}
