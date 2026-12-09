import { Controller } from "@hotwired/stimulus"
import { dockWidth, holdDockRoom } from "lostcoords/ui/helpers/dock_room"
import { watchKeyboard } from "lostcoords/ui/helpers/keyboard"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"

// Marks the link pressed current at once, before its page arrives, and keeps a row's current link
// in view. The indicator is tied to the current link in CSS (anchor positioning), so it slides to
// whichever link is marked, and a row's edges fade by its own scroll (nav-list.css): nothing here
// measures the links or follows a scroll. The list has data-lc-current while a link is current,
// which the indicator shows by.
export default class extends Controller {
  static targets = ["link"]

  connect() {
    this.releases = [
      // A docked nav list hides with the dock while the on-screen keyboard is open, and one that
      // isn't an lc_dock's own keeps the page's room for itself (helpers/dock_room).
      this.element.matches("[class*='lc-nav-list--dock']") ? watchKeyboard() : () => {},
      this.element.matches("[class*='lc-nav-list--dock']:not(.lc-dock *)")
        ? holdDockRoom(this.element, dockWidth(this.element))
        : () => {},
      ...this.linkTargets.map((link) => keepThroughMorph(link, ["data-lc-nav-initial"])),
    ]
    // The link the server marked keeps a data attribute, so a page restored from Turbo's cache
    // marks it again instead of the link clicked before leaving. A click on a link to the same
    // page, such as an anchor, keeps the clicked link current.
    const initial = this.linkTargets.find((link) => link.hasAttribute("data-lc-nav-initial"))
    if (initial) this.mark(initial)
    else {
      this.currentLink?.setAttribute("data-lc-nav-initial", "")
      this.markList(Boolean(this.currentLink))
    }
    this.reveal()
  }

  disconnect() {
    for (const release of this.releases) release()
  }

  // A link that opens elsewhere leaves this page as it is, so its current link stays.
  select(event) {
    const link = event.currentTarget
    if (event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return
    if (link.origin !== location.origin) return

    this.mark(link)
  }

  mark(current) {
    for (const link of this.linkTargets) {
      if (link === current) link.setAttribute("aria-current", "page")
      else link.removeAttribute("aria-current")
    }
    this.markList(true)
  }

  markList(current) {
    if (this.element.hasAttribute("data-lc-current") !== current)
      this.element.toggleAttribute("data-lc-current", current)
  }

  get currentLink() {
    return this.linkTargets.find((link) => link.getAttribute("aria-current") === "page")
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
