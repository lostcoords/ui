import { Controller } from "@hotwired/stimulus"
import { nearest, pace, project, rubberBand, trackDrag } from "lostcoords/ui/helpers/drag"
import { finished } from "lostcoords/ui/helpers/top_layer"
import { isSheetViewport } from "lostcoords/ui/helpers/viewport"

const RUBBER_ROOM = 120

// A sheet that stays on a phone's screen and rests at named heights, such as a list over a map.
// The stylesheet owns every rest and the motion between them: the element shows its rest in
// data-snap, and each rest's visible height is a custom property, --lc-snap-sheet-<rest>. This
// follows the finger and picks where to land, with lc_sheet's gesture: the first move decides
// whether a drag belongs to the sheet or to its scrolling body, and a release carries the finger's
// speed into the nearest rest. It dispatches lc-snap-sheet:snap with { snap }.
export default class extends Controller {
  static targets = ["handle", "body"]
  // The rests, lowest first.
  static values = { rests: { type: String, default: "peek half full" } }

  connect() {
    this.stopDrag = trackDrag(this.element, {
      enabled: () => isSheetViewport(),
      claims: (move) => this.claims(move),
      // A mouse drags by the handle only; the body keeps its clicks and text selection.
      grip: (event) => this.hasHandleTarget && this.handleTarget.contains(event.target),
      start: () => this.startDrag(),
      move: (dy) => this.follow(dy),
      end: (velocity) => this.release(velocity),
    })
  }

  disconnect() {
    this.stopDrag()
  }

  get names() {
    return this.restsValue.split(/\s+/)
  }

  get snap() {
    return this.element.dataset.snap
  }

  // A tap on the handle, or Enter or Space on it, steps up through the rests and back to the lowest.
  cycle() {
    const names = this.names
    this.settle(names[(names.indexOf(this.snap) + 1) % names.length])
  }

  // Tabbing into the body opens the sheet fully, so the focused element is on screen.
  reveal(event) {
    if (!isSheetViewport() || !this.hasBodyTarget || !this.bodyTarget.contains(event.target)) return
    if (event.target.matches(":focus-visible")) this.settle(this.names.at(-1))
  }

  // Dropping the inline pose hands the sheet back to its CSS rest, which it transitions to.
  settle(snap) {
    const style = this.element.style
    this.element.dataset.snap = snap
    style.transform = ""
    style.transition = ""
    const settling = (this.settling = finished(this.element).then(() => {
      if (this.settling === settling) style.removeProperty("--lc-sheet-duration")
    }))
    this.dispatch("snap", { detail: { snap } })
  }

  // Below its highest rest the body can't scroll, so every vertical drag is the sheet's. At the
  // highest the body scrolls, and the sheet only takes a pull down once the body is at its top.
  claims({ dy, target }) {
    const inBody = this.hasBodyTarget && this.bodyTarget.contains(target)
    if (this.snap !== this.names.at(-1) || !inBody) return true
    return dy > 0 && this.bodyTarget.scrollTop <= 0
  }

  startDrag() {
    this.settling = null
    this.element.style.removeProperty("--lc-sheet-duration")
    this.drag = { rests: this.rests(), visible: this.visibleHeight() }
    this.element.style.transition = "none"
  }

  follow(dy) {
    const { rests, visible } = this.drag
    const shown = rubberBand(visible - dy, {
      min: rests[0].height,
      max: rests.at(-1).height,
      room: RUBBER_ROOM,
    })
    this.element.style.transform = `translateY(${this.element.offsetHeight - shown}px)`
  }

  release(velocity) {
    const visible = this.visibleHeight()
    const target = nearest(this.drag.rests, project(visible, velocity))
    // A fling toward the rest keeps the finger's speed; a slow lift gets the full beat.
    const toward = Math.sign(visible - target.height) === Math.sign(velocity)
    pace(this.element, visible - target.height, toward ? velocity : 0)
    this.settle(target.snap)
  }

  // Each rest's visible height, resolved from the CSS that defines it (rem, dvh, calc).
  rests() {
    return this.names.map((snap) => {
      const probe = document.createElement("div")
      probe.style.cssText = `position: absolute; visibility: hidden; block-size: var(--lc-snap-sheet-${snap})`
      this.element.append(probe)
      const height = probe.getBoundingClientRect().height
      probe.remove()
      return { snap, height }
    })
  }

  // The sheet's height less however far it is slid down off the screen.
  visibleHeight() {
    const transform = getComputedStyle(this.element).transform
    const slid = transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42
    return this.element.offsetHeight - slid
  }
}
