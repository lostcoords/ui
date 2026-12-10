// The arithmetic of dragging one item through a vertical list, for lc-reorder. Each function is
// pure: the controller reads every box once, as the drag begins, and these work from those numbers.

// Where the dragged item lands: the furthest item past whose centre the dragged item's centre has
// moved, or where it started. centres are every item's centre at rest, the dragged one's included.
export function slotIndex(centres, from, centre) {
  let to = from
  for (let index = from + 1; index < centres.length; index++)
    if (centre > centres[index]) to = index
  for (let index = from - 1; index >= 0; index--) if (centre < centres[index]) to = index
  return to
}

// How far an item at rest moves to make room while the item from from is held over to: the items
// it passes step towards where it came from, by its height and the gap after it.
export function shiftFor(index, from, to, slot) {
  if (from < to && index > from && index <= to) return -slot
  if (to < from && index >= to && index < from) return slot
  return 0
}

// The speed, in pixels a frame, at which a list scrolls while a pointer at y is held within zone of
// the top or the bottom of the visible part of its scroller: faster the nearer the edge.
export function edgeSpeed(y, top, bottom, { zone = 48, max = 16 } = {}) {
  const room = Math.min(zone, (bottom - top) / 3)
  if (y < top + room) return -Math.round(max * Math.min(1, (top + room - y) / room))
  if (y > bottom - room) return Math.round(max * Math.min(1, (y - (bottom - room)) / room))
  return 0
}

// The moves that put the item at from at to while the item itself stays in the document, so the
// keyboard focus inside it stays: the items between step around it.
export function placeAround(items, from, to) {
  if (to < from) return { after: items.slice(to, from) }
  if (to > from) return { before: items.slice(from + 1, to + 1) }
  return {}
}
