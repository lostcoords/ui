import { LcController } from "../helpers/controller.js"
import { dockWidth, holdDockRoom } from "../helpers/dock_room.js"
import { watchKeyboard } from "../helpers/keyboard.js"

const CARRY_FOR = 1000
const MOVES_AT_ONCE = CSS.supports("-moz-appearance", "none")
let carried = { at: 0, boxes: new Map() }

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
document.addEventListener("lc:leave", ({ detail }) => {
  if (detail.kind === "render" || detail.kind === "frame") noteIndicators()
})
document.addEventListener("lc:arrive", () => {
  carried = { at: 0, boxes: new Map() }
})

export default class extends LcController {
  static on = { click: { "nav-list-link": "select" } }

  setup() {
    this.releases = [
      this.element.matches("[class*='lc-nav-list--dock']") ? watchKeyboard() : () => {},
      this.element.matches("[class*='lc-nav-list--dock']:not(.lc-dock *)")
        ? holdDockRoom(this.element, dockWidth(this.element))
        : () => {},
    ]
    this.keepAttributes(this.links, ["data-lc-nav-initial"])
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

  carryIndicator() {
    const from = carried.boxes.get(this.element.id)
    carried.boxes.delete(this.element.id)
    const indicator = this.indicator
    if (!from || !indicator?.offsetParent || performance.now() - carried.at > CARRY_FOR) return
    this.slideIndicator(indicator, from)
  }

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

  reveal() {
    const link = this.currentLink
    const row = this.element
    if (!link?.offsetParent || row.scrollWidth <= row.clientWidth) return

    const [box, frame] = [link.getBoundingClientRect(), row.getBoundingClientRect()]
    if (box.left < frame.left) row.scrollLeft -= frame.left - box.left
    else if (box.right > frame.right) row.scrollLeft += box.right - frame.right
  }
}
