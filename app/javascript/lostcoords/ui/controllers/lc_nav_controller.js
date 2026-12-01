import { Controller } from "@hotwired/stimulus"
import { watchKeyboard } from "lostcoords/ui/helpers/keyboard"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"

// Each visit renders a new nav, so the indicator's last spot is kept per nav label and the new one
// slides from there to its current link.
const spots = new Map()

// One indicator slides to the current link, and a row that scrolls keeps that link in view and
// marks which of its edges have more to show.
export default class extends Controller {
  static targets = ["indicator", "link"]

  connect() {
    this.key = this.element.getAttribute("aria-label")
    // A refresh morphs against server HTML, which carries neither the indicator's place nor these
    // marks.
    this.releases = [
      // A docked nav list hides with the dock while the on-screen keyboard is open.
      this.element.matches("[class*='lc-nav-list--dock']") ? watchKeyboard() : () => {},
      keepThroughMorph(this.element, [
        "data-indicator",
        "data-overflow-start",
        "data-overflow-end",
      ]),
      keepThroughMorph(this.indicatorTarget, ["style"]),
      ...this.linkTargets.map((link) => keepThroughMorph(link, ["data-lc-nav-initial"])),
    ]
    // The link the server marked keeps a data attribute, so a page restored from Turbo's cache
    // marks it again instead of the link clicked before leaving. A click on a link to the same
    // page, such as an anchor, keeps the clicked link current.
    const initial = this.linkTargets.find((link) => link.hasAttribute("data-lc-nav-initial"))
    if (initial) this.mark(initial)
    else this.currentLink?.setAttribute("data-lc-nav-initial", "")

    // The observer reports once on observe, after the first placement below.
    let observed = false
    this.observer = new ResizeObserver(() => {
      if (observed) this.place({ animate: false })
      observed = true
    })
    this.observer.observe(this.element)
    this.edges = () => this.markEdges()
    this.element.addEventListener("scroll", this.edges, { passive: true })

    const previous = spots.get(this.key)
    if (previous) this.move(previous, { animate: false })
    this.reveal()
    this.frame = requestAnimationFrame(() => this.place({ animate: Boolean(previous) }))
  }

  disconnect() {
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    this.element.removeEventListener("scroll", this.edges)
    for (const release of this.releases) release()
  }

  // A link that opens elsewhere leaves this page as it is, so its current link stays.
  select(event) {
    const link = event.currentTarget
    if (event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return
    if (link.origin !== location.origin) return

    this.mark(link)
    this.place({ animate: true })
  }

  mark(current) {
    for (const link of this.linkTargets) {
      if (link === current) link.setAttribute("aria-current", "page")
      else link.removeAttribute("aria-current")
    }
  }

  get currentLink() {
    return this.linkTargets.find((link) => link.getAttribute("aria-current") === "page")
  }

  // Scrolls a row so its current link is in view, without scrolling the page.
  reveal() {
    const link = this.currentLink
    const row = this.element
    if (link?.offsetParent && row.scrollWidth > row.clientWidth) {
      const [box, frame] = [link.getBoundingClientRect(), row.getBoundingClientRect()]
      if (box.left < frame.left) row.scrollLeft -= frame.left - box.left
      else if (box.right > frame.right) row.scrollLeft += box.right - frame.right
    }
    this.markEdges()
  }

  markEdges() {
    const row = this.element
    const before = Math.abs(row.scrollLeft)
    row.toggleAttribute("data-overflow-start", before > 1)
    row.toggleAttribute("data-overflow-end", row.scrollWidth - row.clientWidth - before > 1)
  }

  place({ animate }) {
    this.markEdges()
    const link = this.currentLink
    if (!link?.offsetParent) {
      this.element.removeAttribute("data-indicator")
      return
    }

    const spot = this.spotOf(link)
    spots.set(this.key, spot)
    this.move(spot, { animate })
  }

  // The link's box in the indicator's frame: from the row's padding box at its inline start, in
  // layout pixels. Read from the boxes on screen, since offsetLeft and offsetWidth round to whole
  // pixels and links that share a row's width (a dock's cells) are rarely whole, then scaled back,
  // so a row that is still zooming in (a dialog opening) measures as it will rest.
  spotOf(link) {
    const row = this.element
    const style = getComputedStyle(row)
    const frame = row.getBoundingClientRect()
    const box = link.getBoundingClientRect()
    const scale = frame.width / Number.parseFloat(style.width) || 1
    const x =
      style.direction === "rtl"
        ? (box.right - frame.right) / scale + Number.parseFloat(style.borderRightWidth)
        : (box.left - frame.left) / scale - row.clientLeft
    return {
      x: x + row.scrollLeft,
      y: (box.top - frame.top) / scale - row.clientTop + row.scrollTop,
      width: box.width / scale,
      height: box.height / scale,
    }
  }

  move({ x, y, width, height }, { animate }) {
    const style = this.indicatorTarget.style
    style.transition = animate ? "" : "none"
    style.translate = `${x}px ${y}px`
    style.width = `${width}px`
    style.height = `${height}px`
    this.element.toggleAttribute("data-indicator", true)
    if (!animate) {
      this.indicatorTarget.offsetWidth
      style.transition = ""
    }
  }
}
