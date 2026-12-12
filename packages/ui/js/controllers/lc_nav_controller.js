import { LcController } from "lostcoords/ui/helpers/controller"
import { dockWidth, holdDockRoom } from "lostcoords/ui/helpers/dock_room"
import { watchKeyboard } from "lostcoords/ui/helpers/keyboard"

// Marks the link pressed current at once, before its page arrives, and keeps a row's current link
// in view. The indicator is tied to the current link in CSS (anchor positioning), so it slides to
// whichever link is marked, and a row's edges fade by its own scroll (nav-list.css): nothing here
// measures the links or follows a scroll. The list has data-lc-current while a link is current,
// which the indicator shows by.
//
// A list with an id that a render replaces (a frame promoted to a visit swaps its tabs along with
// its content, a page visit its layout's nav) is a new element, so its indicator would simply be
// there. The render's start notes where each list's indicator stood, and the new list's indicator
// starts there and slides to its link by the same transition. Content swaps at once either way.
const CARRY_FOR = 1000
// Firefox moves an anchor() inset at once, without its transition, so a click there slides the
// indicator by hand. Elsewhere the transition is the slide, and a click reads no layout to know it.
const MOVES_AT_ONCE = CSS.supports("-moz-appearance", "none")
let carried = { at: 0, boxes: new Map() }

// The indicator's box in its list, as insets from the list's padding box.
function insetsOf(list, indicator) {
  const [box, frame] = [indicator.getBoundingClientRect(), list.getBoundingClientRect()]
  const [left, top] = [
    frame.left + list.clientLeft - list.scrollLeft,
    frame.top + list.clientTop - list.scrollTop,
  ]
  return {
    insetBlockStart: `${box.top - top}px`,
    insetInlineStart: `${box.left - left}px`,
    insetBlockEnd: `${list.clientHeight - (box.bottom - top)}px`,
    insetInlineEnd: `${list.clientWidth - (box.right - left)}px`,
  }
}

function noteIndicators() {
  const boxes = new Map()
  for (const list of document.querySelectorAll(".lc-nav-list[id][data-lc-current]")) {
    const indicator = list.querySelector(':scope > [data-slot="nav-list-indicator"]')
    if (indicator?.offsetParent) boxes.set(list.id, insetsOf(list, indicator))
  }
  carried = { at: performance.now(), boxes }
}
// A page or a frame replaced (its render has an incoming body, or it is a region), not the page
// leaving for another visit that may yet stop. A morph keeps its lists, so the arrival drops the
// notes, which every render's arrival does: a list that connected in the render has used them.
document.addEventListener("lc:leave", ({ detail }) => {
  if (detail.incoming || detail.target !== document) noteIndicators()
})
document.addEventListener("lc:arrive", () => {
  carried = { at: 0, boxes: new Map() }
})

export default class extends LcController {
  static on = { click: { "nav-list-link": "select" } }

  setup() {
    this.releases = [
      // A docked nav list hides with the dock while the on-screen keyboard is open, and one that
      // isn't an lc_dock's own keeps the page's room for itself (helpers/dock_room).
      this.element.matches("[class*='lc-nav-list--dock']") ? watchKeyboard() : () => {},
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
    this.reveal()
    this.carryIndicator()
  }

  teardown() {
    for (const release of this.releases) release()
  }

  // A link that opens elsewhere leaves this page as it is, so its current link stays.
  select(event, link) {
    if (event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return
    if (link.origin !== location.origin) return

    this.mark(link, { slide: true })
  }

  mark(current, { slide = false } = {}) {
    const indicator = slide && MOVES_AT_ONCE && this.indicator
    const from = indicator?.offsetParent && insetsOf(this.element, indicator)
    for (const link of this.links) {
      if (link === current) link.setAttribute("aria-current", "page")
      else link.removeAttribute("aria-current")
    }
    this.markList(true)
    // The indicator's own transition didn't start: slide it here instead.
    if (from && !indicator.getAnimations().some((animation) => animation instanceof CSSTransition))
      this.slideIndicator(indicator, from)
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

  // Starts the indicator where the list it replaces had it, and moves it to its link.
  carryIndicator() {
    const from = carried.boxes.get(this.element.id)
    carried.boxes.delete(this.element.id)
    const indicator = this.indicator
    if (!from || !indicator?.offsetParent || performance.now() - carried.at > CARRY_FOR) return
    this.slideIndicator(indicator, from)
  }

  // Moves the indicator from a measured box to the one it has now, over its own inset transition
  // (its motion tokens, and none under reduced motion). Both ends are lengths: Firefox doesn't
  // interpolate to an anchor() inset.
  slideIndicator(indicator, from) {
    const style = getComputedStyle(indicator)
    const list = (value) => value.split(/,(?![^(]*\))/).map((part) => part.trim())
    const index = list(style.transitionProperty).findIndex((name) => /^(all|inset)/.test(name))
    if (index < 0) return
    const durations = list(style.transitionDuration)
    const easings = list(style.transitionTimingFunction)
    const duration = Number.parseFloat(durations[index % durations.length]) * 1000
    const easing = easings[index % easings.length]
    if (duration) indicator.animate([from, insetsOf(this.element, indicator)], { duration, easing })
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
