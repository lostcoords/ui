// Places a top-layer panel beside the element it belongs to. CSS anchor positioning would do this
// in the stylesheet, but the kit's Safari floor (17.5) has none.

const MARGIN = 8
const OPPOSITE = { top: "bottom", bottom: "top", left: "right", right: "left" }

// Where a panel of width × height goes beside anchor (a rect), inside bounds. side is the edge of
// the anchor it opens from; it flips to the other edge when it doesn't fit there and does on the
// other. align lines it up along that edge: start and end follow the writing direction. The result
// is clamped into bounds, less a margin.
export function position({
  anchor,
  width,
  height,
  bounds,
  side = "bottom",
  align = "end",
  offset = 4,
  rtl = false,
}) {
  const room = {
    top: anchor.top - bounds.top,
    bottom: bounds.bottom - anchor.bottom,
    left: anchor.left - bounds.left,
    right: bounds.right - anchor.right,
  }
  const vertical = side === "top" || side === "bottom"
  const needed = (vertical ? height : width) + offset + MARGIN
  if (room[side] < needed && room[OPPOSITE[side]] >= needed) side = OPPOSITE[side]
  // A panel taller than the room on its side scrolls inside that room rather than covering its
  // anchor. One that fits on neither side keeps the side it was given and takes the larger room.
  if (vertical && room[side] < needed && room[OPPOSITE[side]] > room[side]) side = OPPOSITE[side]
  const maxHeight = vertical ? Math.max(0, room[side] - offset - MARGIN) : null
  if (vertical) height = Math.min(height, maxHeight)

  let left
  let top
  if (vertical) {
    top = side === "bottom" ? anchor.bottom + offset : anchor.top - offset - height
    const [start, end] = rtl
      ? [anchor.right - width, anchor.left]
      : [anchor.left, anchor.right - width]
    left =
      align === "start" ? start : align === "end" ? end : anchor.left + (anchor.width - width) / 2
  } else {
    left = side === "right" ? anchor.right + offset : anchor.left - offset - width
    top =
      align === "start"
        ? anchor.top
        : align === "end"
          ? anchor.bottom - height
          : anchor.top + (anchor.height - height) / 2
  }
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max))
  return {
    side,
    left: clamp(left, bounds.left + MARGIN, bounds.right - MARGIN - width),
    top: clamp(top, bounds.top + MARGIN, bounds.bottom - MARGIN - height),
    maxHeight,
  }
}

// Chrome floating over the bottom of the page ([data-lc-top-layer-floor], such as lc_dock) is the
// floor: a panel that would open under it flips or tucks above it.
function bounds(anchor) {
  let bottom = window.innerHeight
  const floor = document.querySelector("[data-lc-top-layer-floor]")
  if (floor?.getClientRects().length && !floor.contains(anchor))
    bottom = Math.min(bottom, floor.getBoundingClientRect().top)
  return { top: 0, left: 0, right: document.documentElement.clientWidth, bottom }
}

// Keeps panel beside anchor while it is open: through scrolling, resizing and its own growth. The
// panel is position: fixed with no margin (a popover or a placed dialog), and as tall as the room
// on the side it opens on allows; it scrolls past that. side and align default
// to the panel's data-side and data-align; data-placed says which side it ended up on. Returns a
// function that stops following.
export function place(panel, anchor, { side, align, offset } = {}) {
  let frame = null
  const update = () => {
    frame = null
    if (!panel.isConnected || !anchor.isConnected) return

    // Measured at its own height, then capped at the room on the side it takes.
    panel.style.maxBlockSize = ""
    const placed = position({
      anchor: anchor.getBoundingClientRect(),
      width: panel.offsetWidth,
      height: panel.scrollHeight,
      bounds: bounds(anchor),
      side: side ?? panel.dataset.side,
      align: align ?? panel.dataset.align,
      offset,
      rtl: getComputedStyle(anchor).direction === "rtl",
    })
    panel.style.left = `${placed.left}px`
    panel.style.top = `${placed.top}px`
    if (placed.maxHeight !== null) panel.style.maxBlockSize = `${placed.maxHeight}px`
    panel.dataset.placed = placed.side
  }
  const schedule = () => {
    frame ??= requestAnimationFrame(update)
  }

  update()
  // A resize is delivered before the frame paints, so a panel that grows as its content loads is
  // never painted at its old spot.
  const resizes = new ResizeObserver(update)
  resizes.observe(panel)
  window.addEventListener("scroll", schedule, { capture: true, passive: true })
  window.addEventListener("resize", schedule, { passive: true })

  return () => {
    if (frame) cancelAnimationFrame(frame)
    resizes.disconnect()
    window.removeEventListener("scroll", schedule, { capture: true })
    window.removeEventListener("resize", schedule)
  }
}
