
const MARGIN = 8
const OPPOSITE = { top: "bottom", bottom: "top", left: "right", right: "left" }

export const anchorsWork = () =>
  globalThis.CSS?.supports("anchor-name: --a") && CSS.supports("top: anchor(--a bottom)")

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

export function place(panel, anchor, options = {}) {
  const opening = (openings.get(panel) ?? 0) + 1
  openings.set(panel, opening)
  const tied = anchorsWork()
  const name = `--_lc-anchor-${++anchors}`
  const anchorName = anchor.style.anchorName
  const gap = options.offset ?? 4
  let rtl = null
  let measured = null

  const update = () => {
    if (!panel.isConnected || !anchor.isConnected) return
    if (panel.style.maxBlockSize) panel.style.maxBlockSize = ""
    rtl ??= getComputedStyle(anchor).direction === "rtl"
    const edges = chrome(anchor)
    const rect = anchor.getBoundingClientRect()
    const right = document.documentElement.clientWidth
    measured = { width: panel.offsetWidth, height: panel.scrollHeight }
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
    const height = cappedHeight(natural, placed.maxHeight) ?? panel.offsetHeight
    clip(panel, edges, placed.top, placed.top + height, scroll)
  }

  update()
  const resizes = new ResizeObserver(() => {
    if (measured?.width === panel.offsetWidth && measured.height === panel.scrollHeight) return
    update()
  })
  resizes.observe(panel)
  window.addEventListener("resize", update, { passive: true })

  return () => {
    resizes.disconnect()
    window.removeEventListener("resize", update)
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

function clip(panel, edges, panelTop, panelBottom, scroll) {
  panel.style.setProperty("--_lc-anchor-clip-top", `${edges.top - panelTop - scroll.top}px`)
  panel.style.setProperty(
    "--_lc-anchor-clip-bottom",
    `${panelBottom + scroll.top - edges.bottom}px`,
  )
  panel.style.setProperty("--_lc-anchor-scroll-range", `${scroll.range}px`)
  markClipped(panel, true)
}

function naturalBox(panel) {
  const style = getComputedStyle(panel)
  if (style.boxSizing !== "border-box" || panel.scrollHeight > panel.clientHeight) return null
  return { height: panel.offsetHeight, min: Number.parseFloat(style.minBlockSize) || 0 }
}

function cappedHeight(natural, maxHeight) {
  if (!natural) return null
  if (maxHeight === null) return natural.height
  return Math.round(Math.max(natural.min, Math.min(natural.height, maxHeight)))
}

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
