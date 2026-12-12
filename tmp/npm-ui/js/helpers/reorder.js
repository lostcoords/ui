
export function slotIndex(centres, from, centre) {
  let to = from
  for (let index = from + 1; index < centres.length; index++)
    if (centre >= centres[index]) to = index
  for (let index = from - 1; index >= 0; index--) if (centre <= centres[index]) to = index
  return to
}

export function shiftFor(index, from, to, slot) {
  if (from < to && index > from && index <= to) return -slot
  if (to < from && index >= to && index < from) return slot
  return 0
}

export function edgeSpeed(y, top, bottom, { zone = 48, max = 16 } = {}) {
  const room = Math.min(zone, (bottom - top) / 3)
  if (y < top + room) return -Math.round(max * Math.min(1, (top + room - y) / room))
  if (y > bottom - room) return Math.round(max * Math.min(1, (y - (bottom - room)) / room))
  return 0
}

export function placeAround(items, from, to) {
  if (to < from) return { after: items.slice(to, from) }
  if (to > from) return { before: items.slice(from + 1, to + 1) }
  return {}
}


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

export function shiftAcross(index, from, to, boxes, slot, rtl = false) {
  const forward = from < to
  if (!(forward ? index > from && index <= to : index >= to && index < from)) return { x: 0, y: 0 }
  const box = boxes[index]
  const neighbour = boxes[forward ? index - 1 : index + 1]
  if (neighbour.top === box.top) return { x: (forward !== rtl ? -1 : 1) * slot, y: 0 }
  return { x: neighbour.left - box.left, y: neighbour.top - box.top }
}

export function landingAcross(from, to, boxes, rtl = false) {
  const held = boxes[from]
  const target = boxes[to]
  const atEnd = from < to !== rtl
  return { left: atEnd ? target.left + target.width - held.width : target.left, top: target.top }
}
