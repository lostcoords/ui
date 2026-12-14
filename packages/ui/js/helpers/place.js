// Places a top-layer panel beside the element it belongs to (its anchor). Where the browser has
// anchor positioning, the panel is tied to its anchor in CSS, so it scrolls with the page like
// anything on it and nothing runs while the page scrolls: it never trails its anchor by a frame or
// sticks to the window's edge once the anchor has scrolled away. Without anchor positioning it is
// placed once and the page holds still while it is open (the caller's holdScroll), so the two
// never come apart.

import { keyboardInset, watchKeyboard } from "lostcoords/ui/helpers/keyboard"

const MARGIN = 8
const OPPOSITE = { top: "bottom", bottom: "top", left: "right", right: "left" }

// Read when used, not when the module loads, so position() runs where there is no CSS (node).
export const anchorsWork = () =>
  globalThis.CSS?.supports("anchor-name: --a") && CSS.supports("top: anchor(--a bottom)")

// Where a panel of width × height goes beside anchor (a rect), inside bounds. side is the edge of
// the anchor it opens from; it flips to the other edge when it doesn't fit there and does on the
// other. reach is the height the side is chosen for when that is more than height: a panel whose
// content changes while it is open takes the side its tallest content fits, so it doesn't jump from
// above its anchor to below it as results come and go. align lines it up along that edge: start and end follow the writing direction. The result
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
  reach = 0,
}) {
  const room = {
    top: anchor.top - bounds.top,
    bottom: bounds.bottom - anchor.bottom,
    left: anchor.left - bounds.left,
    right: bounds.right - anchor.right,
  }
  const vertical = side === "top" || side === "bottom"
  const needed = (vertical ? Math.max(height, reach) : width) + offset + MARGIN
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
  // What an on-screen keyboard leaves of the screen bounds a panel too: innerHeight ignores it, and
  // a list opened below its field would sit behind the keys.
  const keys = keyboardInset().keyboard > 0 ? window.visualViewport : null
  const seen = { top: keys?.offsetTop ?? 0, bottom: keys ? keys.offsetTop + keys.height : Infinity }
  const header = document.querySelector(".lc-app-header")
  const glass = header?.querySelector('[data-slot="app-header-glass"]') ?? header
  const floor = document.querySelector("[data-lc-top-layer-floor]")
  return {
    clips: !anchor.closest("dialog, [popover], .lc-app-header, [data-lc-top-layer-floor]"),
    top: Math.max(
      seen.top,
      glass?.getClientRects().length && !header.contains(anchor)
        ? glass.getBoundingClientRect().bottom
        : 0,
    ),
    bottom: Math.min(
      seen.bottom,
      floor?.getClientRects().length && !floor.contains(anchor)
        ? floor.getBoundingClientRect().top
        : window.innerHeight,
    ),
  }
}

const CLIP = ["--_lc-anchor-clip-top", "--_lc-anchor-clip-bottom", "--_lc-anchor-scroll-range"]
const PLACE = ["position", "inset", "top", "left", "bottom", "max-block-size", "position-anchor"]
const openings = new WeakMap()
let anchors = 0

// Places panel beside anchor while it is open. The panel is position: fixed with no margin (a
// popover or a placed dialog), and as tall as the room on the side it opens on allows; it scrolls
// past that. side and align default to the panel's data-side and data-align; data-placed says
// which side it took; options.reach: true chooses the side for the panel's CSS max height (see
// position). The side, the height and the place along that side are chosen as it opens,
// and again only when it or the window changes size. Returns the function that lets it go: the
// panel then leaves from where it is, and its place is cleared once its exit has run.
//
// Each placing reads everything it needs (the anchor, the chrome, the panel's size, the page's
// scroll) before it writes anything, so the page is laid out once for it, not again after each
// write. The anchor's writing direction is read once per opening.
export function place(panel, anchor, options = {}) {
  const opening = (openings.get(panel) ?? 0) + 1
  openings.set(panel, opening)
  const tied = anchorsWork()
  const name = `--_lc-anchor-${++anchors}`
  const anchorName = anchor.style.anchorName
  const gap = options.offset ?? 4
  let rtl = null
  // The panel's own size the last placing was worked out from.
  let measured = null

  const update = () => {
    if (!panel.isConnected || !anchor.isConnected) return
    // Measured at its own height, then capped at the room on the side it takes.
    if (panel.style.maxBlockSize) panel.style.maxBlockSize = ""
    rtl ??= getComputedStyle(anchor).direction === "rtl"
    const edges = chrome(anchor)
    const rect = anchor.getBoundingClientRect()
    const right = document.documentElement.clientWidth
    measured = { width: panel.offsetWidth, height: panel.scrollHeight }
    const reach = options.reach ? Number.parseFloat(getComputedStyle(panel).maxBlockSize) || 0 : 0
    const natural = tied && edges.clips ? naturalBox(panel) : null
    const scroller = document.scrollingElement
    const scroll = tied &&
      edges.clips && {
        top: scroller.scrollTop,
        range: scroller.scrollHeight - scroller.clientHeight,
      }
    const placed = position({
      anchor: rect,
      width: measured.width,
      height: measured.height,
      reach,
      bounds: { top: edges.top, left: 0, right, bottom: edges.bottom },
      side: options.side ?? panel.dataset.side,
      align: options.align ?? panel.dataset.align,
      offset: gap,
      rtl,
    })

    if (tied) {
      anchor.style.anchorName = name
      panel.style.positionAnchor = name
    }
    panel.style.inset = "auto"
    panel.style.left = `${placed.left}px`
    if (!tied) panel.style.top = `${placed.top}px`
    else if (placed.side === "bottom") panel.style.top = `calc(anchor(${name} bottom) + ${gap}px)`
    else if (placed.side === "top") panel.style.bottom = `calc(anchor(${name} top) + ${gap}px)`
    else panel.style.top = `calc(anchor(${name} top) + ${placed.top - rect.top}px)`
    if (placed.maxHeight !== null) panel.style.maxBlockSize = `${placed.maxHeight}px`
    panel.dataset.placed = placed.side
    if (!scroll) {
      markClipped(panel, false)
      return
    }
    // Where it sits once open: measured, the panel would still be in its entry pose. Its height
    // follows from the numbers above, unless its own stylesheet caps it too.
    const height = cappedHeight(natural, placed.maxHeight) ?? panel.offsetHeight
    clip(panel, edges, placed.top, placed.top + height, scroll)
  }

  update()
  // A resize is delivered before the frame paints, so a panel that grows as its content loads is
  // never painted at its old spot. Its first delivery, as it starts to watch, reports the size the
  // panel was just placed at: placed again only when that size isn't the one it was placed from.
  // The panel is laid out when a resize is delivered, so reading its size there costs nothing.
  const resizes = new ResizeObserver(() => {
    if (measured?.width === panel.offsetWidth && measured.height === panel.scrollHeight) return
    update()
  })
  resizes.observe(panel)
  window.addEventListener("resize", update, { passive: true })
  // The keyboard rising or leaving, or the visible part panning under it, moves the room too.
  const stopWatching = watchKeyboard(update)

  return () => {
    resizes.disconnect()
    stopWatching()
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
// scroll moves it from there. scroll is the page's scroll position and range, read before placing.
function clip(panel, edges, panelTop, panelBottom, scroll) {
  panel.style.setProperty("--_lc-anchor-clip-top", `${edges.top - panelTop - scroll.top}px`)
  panel.style.setProperty(
    "--_lc-anchor-clip-bottom",
    `${panelBottom + scroll.top - edges.bottom}px`,
  )
  panel.style.setProperty("--_lc-anchor-scroll-range", `${scroll.range}px`)
  markClipped(panel, true)
}

// The panel's border-box height as it lays out by itself, with no max-block-size of place()'s, and
// its min-block-size; null when its own stylesheet caps it or it isn't sized by its border box, as
// then only measuring it once placed tells how tall it is.
function naturalBox(panel) {
  const style = getComputedStyle(panel)
  if (style.boxSizing !== "border-box" || panel.scrollHeight > panel.clientHeight) return null
  return { height: panel.offsetHeight, min: Number.parseFloat(style.minBlockSize) || 0 }
}

// Its height once place() caps it at maxHeight (null: not capped), rounded as offsetHeight is.
function cappedHeight(natural, maxHeight) {
  if (!natural) return null
  if (maxHeight === null) return natural.height
  return Math.round(Math.max(natural.min, Math.min(natural.height, maxHeight)))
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
