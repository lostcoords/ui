import { LcController } from "lostcoords/ui/helpers/controller"
import { dockWidth, holdDockRoom } from "lostcoords/ui/helpers/dock_room"
import { watchKeyboardOpen } from "lostcoords/ui/helpers/keyboard_open"
import { motionToken, prefersReducedMotion } from "lostcoords/ui/helpers/viewport"

// Marks the link pressed current at once, before its page arrives, and keeps a row's current link
// in view. The indicator is tied to the current link in CSS (anchor positioning), so it is at
// whichever link is marked in the same frame, and a row's edges fade by its own scroll
// (nav-list.css): nothing here measures the links or follows a scroll. The list has
// data-lc-current while a link is current, which the indicator shows by.
//
// A tab bar is usually replaced by the navigation it starts (a frame swaps its tabs along with its
// content, a visit its layout's nav), so a slide would be cut off by the render; the indicator
// switches at once. slide: moves it over a transform instead, for a list nothing replaces.
//
// A link that swaps a frame also sets the page's scroll, in the arrival of the frame's render,
// which the host sends before the paint: the first frame painted is the new content at its final
// position (scroll: keep or top, in data-lc-nav-scroll).
const TAPPED_FOR = 5000
let tapped = null

function stickyOffset() {
  return Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
}

// Puts the page where the tab swap wants it. Scroll anchoring is off for the frame meanwhile, so a
// page that is scrolled doesn't move as the frame's height changes.
function scrollForSwap(list, frame) {
  const mode = list.dataset.lcNavScroll ?? "keep"
  if (mode === "false") return
  frame.style.overflowAnchor = "none"
  const release = () => requestAnimationFrame(() => frame.style.removeProperty("overflow-anchor"))
  requestAnimationFrame(release)

  // A bar outside the frame (a dock) isn't in the scrolled area: the new section starts at the top.
  const inside = frame.contains(list)
  const edge = (inside ? list : frame).getBoundingClientRect().top - stickyOffset()
  if (mode === "top" || !inside || edge < 0) scrollBy({ top: edge, behavior: "instant" })
}

document.addEventListener("lc:leave", ({ detail }) => {
  if (detail.kind === "render") tapped = null
})
document.addEventListener("lc:arrive", ({ detail: { kind, target } }) => {
  if (kind !== "frame" || !tapped) return
  const { list, at } = tapped
  tapped = null
  if (performance.now() - at > TAPPED_FOR) return
  const arrived = list.isConnected ? list : target.querySelector("[data-controller~='lc-nav']")
  if (arrived) scrollForSwap(arrived, target)
})

export default class extends LcController {
  static on = { click: { "nav-list-link": "select" } }

  setup() {
    this.releases = [
      // A docked nav list hides with the dock while the on-screen keyboard is open, and one that
      // isn't an lc_dock's own keeps the page's room for itself (helpers/dock_room).
      this.element.matches("[class*='lc-nav-list--dock']") ? watchKeyboardOpen() : () => {},
      this.element.matches("[class*='lc-nav-list--dock']:not(.lc-dock *)")
        ? holdDockRoom(this.element, dockWidth(this.element))
        : () => {},
    ]
    this.keepAttributes(this.links, ["data-lc-nav-initial"])
    // The link the server marked keeps a data attribute, so a page restored from Turbo's cache
    // marks it again instead of the link clicked before leaving. A click on a link to the same
    // page, such as an anchor, keeps the clicked link current.
    const initial = this.links.find((link) => link.hasAttribute("data-lc-nav-initial"))
    if (initial) this.mark(initial)
    else {
      this.currentLink?.setAttribute("data-lc-nav-initial", "")
      this.markList(Boolean(this.currentLink))
    }
    // Measuring a vertical sidebar here forces layout before its scroll keeper runs.
    if (this.element.classList.contains("lc-nav-list--horizontal")) this.reveal()
  }

  teardown() {
    for (const release of this.releases) release()
  }

  // A link that opens elsewhere leaves this page as it is, so its current link stays.
  select(event, link) {
    if (event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return
    if (link.origin !== location.origin) return

    if (link.getAttribute("aria-current") === "page") this.scrollToSection(link)
    tapped = { list: this.element, at: performance.now() }
    this.mark(link, this.slides && this.boxesFor(link))
  }

  mark(current, boxes) {
    for (const link of this.links) {
      if (link === current) link.setAttribute("aria-current", "page")
      else link.removeAttribute("aria-current")
    }
    this.markList(true)
    if (boxes) this.slideIndicator(boxes)
  }

  markList(current) {
    if (this.element.hasAttribute("data-lc-current") !== current)
      this.element.toggleAttribute("data-lc-current", current)
  }

  get links() {
    return this.parts("nav-list-link")
  }

  get currentLink() {
    return this.links.find((link) => link.getAttribute("aria-current") === "page")
  }

  get indicator() {
    return this.part("nav-list-indicator")
  }

  // Pressing the current tab again goes to the top of its section, as on iOS.
  scrollToSection(link) {
    if ((this.element.dataset.lcNavScroll ?? "keep") === "false") return
    const section =
      link.closest("turbo-frame") ??
      document.getElementById(link.dataset.turboFrame) ??
      this.element
    scrollBy({ top: section.getBoundingClientRect().top - stickyOffset(), behavior: "instant" })
  }

  get slides() {
    return this.element.classList.contains("lc-nav-list--slide") && !prefersReducedMotion()
  }

  // Where the indicator is and where the link is, read before anything is written so a tap
  // costs one layout.
  boxesFor(link) {
    const indicator = this.indicator
    if (!indicator?.offsetParent) return null
    return { from: indicator.getBoundingClientRect(), to: link.getBoundingClientRect() }
  }

  // Moves the indicator from the box it had to the one it has now (the link's), as a transform on
  // the compositor: a busy main thread doesn't freeze it.
  slideIndicator({ from, to }) {
    const indicator = this.indicator
    const duration = motionToken("--lc-duration-enter-sm")
    if (!duration || !to.width || !to.height) return
    const easing = motionToken("--lc-ease-decelerate")
    const [dx, dy] = [from.left - to.left, from.top - to.top]
    const scale = `scale(${from.width / to.width}, ${from.height / to.height})`
    indicator.animate(
      [{ transform: `translate(${dx}px, ${dy}px) ${scale}` }, { transform: "none" }],
      { duration, easing },
    )
  }

  // Scrolls a row so its current link is in view, without scrolling the page.
  reveal() {
    const link = this.currentLink
    const row = this.element
    if (!link?.offsetParent || row.scrollWidth <= row.clientWidth) return

    const [box, frame] = [link.getBoundingClientRect(), row.getBoundingClientRect()]
    if (box.left < frame.left) row.scrollLeft -= frame.left - box.left
    else if (box.right > frame.right) row.scrollLeft += box.right - frame.right
  }
}
