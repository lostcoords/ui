// Places a top-layer panel beside the element it belongs to (its anchor). Where the browser has
// anchor positioning, the panel is tied to its anchor in CSS, so it scrolls with the page like
// anything on it and nothing runs while the page scrolls: it never trails its anchor by a frame or
// sticks to the window's edge once the anchor has scrolled away. Without anchor positioning it is
// placed once and the page holds still while it is open (the caller's holdScroll), so the two
// never come apart.

const MARGIN = 8
const OPPOSITE = { top: "bottom", bottom: "top", left: "right", right: "left" }

// Read when used, not when the module loads, so position() runs where there is no CSS (node).
export const anchorsWork = () =>
  globalThis.CSS?.supports("anchor-name: --a") && CSS.supports("top: anchor(--a bottom)")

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

// The page's chrome a panel opens inside and passes under: the sticky header (lc_app_header's
// glass) above, and below it whatever floats over the bottom of the page ([data-lc-top-layer-floor],
// such as lc_dock). A panel whose anchor is in that chrome, or in a dialog or another panel, never
// moves, so nothing cuts it.
function chrome(anchor) {
  const header = document.querySelector(".lc-app-header")
  const glass = header?.querySelector('[data-slot="app-header-glass"]') ?? header
  const floor = document.querySelector("[data-lc-top-layer-floor]")
  return {
    clips: !anchor.closest("dialog, [popover], .lc-app-header, [data-lc-top-layer-floor]"),
    top:
      glass?.getClientRects().length && !header.contains(anchor)
        ? glass.getBoundingClientRect().bottom
        : 0,
    bottom:
      floor?.getClientRects().length && !floor.contains(anchor)
        ? floor.getBoundingClientRect().top
        : window.innerHeight,
  }
}

const CLIP = ["--_lc-anchor-clip-top", "--_lc-anchor-clip-bottom", "--_lc-anchor-scroll-range"]
const PLACE = ["position", "inset", "top", "left", "bottom", "max-block-size", "position-anchor"]
const openings = new WeakMap()
let anchors = 0

// Places panel beside anchor while it is open. The panel is position: fixed with no margin (a
// popover or a placed dialog), and as tall as the room on the side it opens on allows; it scrolls
// past that. side and align default to the panel's data-side and data-align; data-placed says
// which side it took. The side, the height and the place along that side are chosen as it opens,
// and again only when it or the window changes size. Returns the function that lets it go: the
// panel then leaves from where it is, and its place is cleared once its exit has run.
export function place(panel, anchor, options = {}) {
  const opening = (openings.get(panel) ?? 0) + 1
  openings.set(panel, opening)
  markClipped(panel, false)
  const tied = anchorsWork()
  const name = `--_lc-anchor-${++anchors}`
  const anchorName = anchor.style.anchorName
  if (tied) {
    anchor.style.anchorName = name
    panel.style.positionAnchor = name
  }
  const gap = options.offset ?? 4

  const update = () => {
    if (!panel.isConnected || !anchor.isConnected) return
    const edges = chrome(anchor)
    // Measured at its own height, then capped at the room on the side it takes.
    panel.style.maxBlockSize = ""
    const rect = anchor.getBoundingClientRect()
    const placed = position({
      anchor: rect,
      width: panel.offsetWidth,
      height: panel.scrollHeight,
      bounds: {
        top: edges.top,
        left: 0,
        right: document.documentElement.clientWidth,
        bottom: edges.bottom,
      },
      side: options.side ?? panel.dataset.side,
      align: options.align ?? panel.dataset.align,
      offset: gap,
      rtl: getComputedStyle(anchor).direction === "rtl",
    })
    panel.style.inset = "auto"
    panel.style.left = `${placed.left}px`
    if (!tied) panel.style.top = `${placed.top}px`
    else if (placed.side === "bottom") panel.style.top = `calc(anchor(${name} bottom) + ${gap}px)`
    else if (placed.side === "top") panel.style.bottom = `calc(anchor(${name} top) + ${gap}px)`
    else panel.style.top = `calc(anchor(${name} top) + ${placed.top - rect.top}px)`
    if (placed.maxHeight !== null) panel.style.maxBlockSize = `${placed.maxHeight}px`
    panel.dataset.placed = placed.side
    // Where it sits once open: measured, the panel would still be in its entry pose.
    if (tied) clip(panel, edges, placed.top, placed.top + panel.offsetHeight)
  }

  update()
  // A resize is delivered before the frame paints, so a panel that grows as its content loads is
  // never painted at its old spot.
  const resizes = new ResizeObserver(update)
  resizes.observe(panel)
  window.addEventListener("resize", update, { passive: true })

  return () => {
    resizes.disconnect()
    window.removeEventListener("resize", update)
    // Its tie to the anchor becomes a fixed place, held until its exit has run. A closed dialog is
    // position: absolute, placed from the top of the page rather than the window, so it would drop
    // by however far the page has scrolled.
    const { top, left } = getComputedStyle(panel)
    const placed = panel.dataset.placed
    const hold = () => {
      panel.style.position = "fixed"
      panel.style.inset = "auto"
      panel.style.top = top
      panel.style.left = left
      panel.style.removeProperty("position-anchor")
      if (placed) panel.dataset.placed = placed
    }
    hold()
    anchor.style.anchorName = anchorName
    // A dialog closing hands its exit to the browser after this returns.
    queueMicrotask(() => {
      if (openings.get(panel) !== opening) return
      hold()
      const exits = panel.getAnimations().filter((animation) => animation instanceof CSSTransition)
      Promise.allSettled(exits.map((animation) => animation.finished)).then(() => {
        if (openings.get(panel) !== opening || panel.matches(":popover-open, [open]")) return
        for (const property of [...PLACE, ...CLIP]) panel.style.removeProperty(property)
        markClipped(panel, false)
        if (panel.matches("dialog")) delete panel.dataset.placed
      })
    })
  }
}

// A panel on the page passes under the header and the floor as the page scrolls, as the page's own
// content does. It stays in the top layer, so instead a scroll-driven animation cuts it at their
// edges (context.css): how far its top runs past the header's edge grows one pixel per pixel
// scrolled, so this works out where the cut is with the page scrolled to its top, once, and the
// scroll moves it from there.
function clip(panel, edges, panelTop, panelBottom) {
  if (!edges.clips) {
    markClipped(panel, false)
    return
  }
  const scroller = document.scrollingElement
  const scrolled = scroller.scrollTop
  panel.style.setProperty("--_lc-anchor-clip-top", `${edges.top - panelTop - scrolled}px`)
  panel.style.setProperty("--_lc-anchor-clip-bottom", `${panelBottom + scrolled - edges.bottom}px`)
  panel.style.setProperty(
    "--_lc-anchor-scroll-range",
    `${scroller.scrollHeight - scroller.clientHeight}px`,
  )
  markClipped(panel, true)
}

// The animation that moves the cut runs on the panel's parent, which is marked too
// (data-lc-anchor-clip-host): a rule matched by what an element contains and nothing else would be
// tried on every element of the page.
function markClipped(panel, clipped) {
  const host = panel.parentElement
  if (clipped) {
    panel.dataset.lcAnchorClipped = ""
    if (host) host.dataset.lcAnchorClipHost = ""
    return
  }
  delete panel.dataset.lcAnchorClipped
  if (host && !host.querySelector(":scope > [data-lc-anchor-clipped]"))
    delete host.dataset.lcAnchorClipHost
}
