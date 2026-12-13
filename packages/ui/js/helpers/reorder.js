// The arithmetic of dragging one item through a vertical list, for lc-reorder. Each function is
// pure: the controller reads every box once, as the drag begins, and these work from those numbers.

// Where the dragged item lands: the furthest item whose centre the dragged item's centre has
// reached, or where it started. centres are every item's centre at rest, the dragged one's included.
// Reached, not passed: held against the list's end, the dragged item's centre is only as far as the
// end item's, never past it. A box's edge is a fraction of a pixel in some engines, so a centre
// within half a pixel of another's has reached it.
const REACH = 0.5

export function slotIndex(centres, from, centre) {
  let to = from
  for (let index = from + 1; index < centres.length; index++)
    if (centre >= centres[index] - REACH) to = index
  for (let index = from - 1; index >= 0; index--) if (centre <= centres[index] + REACH) to = index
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

// ── Along a line ─────────────────────────────────────────────────────────────
// A list whose items run along a line, which may wrap onto more lines. boxes are every item's box
// at rest ({ left, top, width, height }, from the list's corner), the dragged one's included.

// Where the dragged item lands: the item whose centre is nearest the dragged item's centre (x, y).
export function nearestIndex(boxes, x, y) {
  let nearest = 0
  let best = Number.POSITIVE_INFINITY
  boxes.forEach((box, index) => {
    const distance = (box.left + box.width / 2 - x) ** 2 + (box.top + box.height / 2 - y) ** 2
    if (distance < best) {
      best = distance
      nearest = index
    }
  })
  return nearest
}

// How far an item at rest moves, { x, y }, while the item from from is held over to: the items it
// passes step towards where it came from. On the line of the item they give way to, by the held
// item's width and the gap after it (slot), which is exact; onto another line, to that item's
// place. rtl: the line runs right to left.
export function shiftAcross(index, from, to, boxes, slot, rtl = false) {
  const forward = from < to
  if (!(forward ? index > from && index <= to : index >= to && index < from)) return { x: 0, y: 0 }
  const box = boxes[index]
  const neighbour = boxes[forward ? index - 1 : index + 1]
  if (neighbour.top === box.top) return { x: (forward !== rtl ? -1 : 1) * slot, y: 0 }
  return { x: neighbour.left - box.left, y: neighbour.top - box.top }
}

// Where the held item's box comes to rest when it moves from from to to, { left, top }: at the end
// of the place it takes that faces where it came from, so it sits where to's item sat.
export function landingAcross(from, to, boxes, rtl = false) {
  const held = boxes[from]
  const target = boxes[to]
  const atEnd = from < to !== rtl
  return { left: atEnd ? target.left + target.width - held.width : target.left, top: target.top }
}
