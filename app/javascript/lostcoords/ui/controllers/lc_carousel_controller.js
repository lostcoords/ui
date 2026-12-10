import { Controller } from "@hotwired/stimulus"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"
import { prefersReducedMotion } from "lostcoords/ui/helpers/viewport"

// lc_carousel. The viewport is a scroll-snap row, so a swipe, a trackpad or the arrow keys in it
// are the browser's own; previous, next and the dots scroll it by a slide. The current slide is
// the one most in view, which an IntersectionObserver on the viewport reports as slides cross it:
// nothing runs while it scrolls between them. The current dot is aria-current, previous and next
// are aria-disabled at the ends, and each change dispatches lc-carousel:change with { index }.
// A change the reader asked for with a button is read out ("2 of 5"); a swipe isn't.
export default class extends Controller {
  static targets = ["viewport", "slide", "previous", "next", "dot", "status"]

  connect() {
    this.index = 0
    this.ratios = new Map()
    // The server renders the first slide as current; a refresh's morph keeps where the reader is.
    this.releases = [...this.dotTargets, ...this.stepTargets].map((element) =>
      keepThroughMorph(element, ["aria-current", "aria-disabled"]),
    )
    this.observer = new IntersectionObserver((entries) => this.observed(entries), {
      root: this.viewportTarget,
      threshold: [0, 0.25, 0.5, 0.75, 1],
    })
    for (const slide of this.slideTargets) this.observer.observe(slide)
  }

  disconnect() {
    this.observer.disconnect()
    for (const release of this.releases) release()
  }

  get stepTargets() {
    return [
      ...(this.hasPreviousTarget ? [this.previousTarget] : []),
      ...(this.hasNextTarget ? [this.nextTarget] : []),
    ]
  }

  previous() {
    this.show(this.index - 1)
  }

  next() {
    this.show(this.index + 1)
  }

  go(event) {
    this.show(this.dotTargets.indexOf(event.currentTarget))
  }

  // Scrolls the row so the slide starts at the viewport's start. Offsets are read in one go and
  // nothing is written before them. In right-to-left text the row scrolls to negative offsets,
  // which the slide's offset from the first slide already is.
  show(index) {
    const slides = this.slideTargets
    const target = Math.max(0, Math.min(index, slides.length - 1))
    if (target === this.index) return
    const left = slides[target].offsetLeft - slides[0].offsetLeft
    this.asked = target
    this.viewportTarget.scrollTo({ left, behavior: prefersReducedMotion() ? "instant" : "smooth" })
  }

  observed(entries) {
    for (const entry of entries) this.ratios.set(entry.target, entry.intersectionRatio)
    let best = this.index
    let most = -1
    this.slideTargets.forEach((slide, index) => {
      const ratio = this.ratios.get(slide) ?? 0
      if (ratio > most + 0.001) {
        best = index
        most = ratio
      }
    })
    if (most > 0) this.mark(best)
  }

  mark(index) {
    if (index === this.index) return
    this.index = index
    this.dotTargets.forEach((dot, i) => {
      if (i === index) dot.setAttribute("aria-current", "true")
      else dot.removeAttribute("aria-current")
    })
    const last = this.slideTargets.length - 1
    this.toggleDisabled(this.hasPreviousTarget && this.previousTarget, index === 0)
    this.toggleDisabled(this.hasNextTarget && this.nextTarget, index === last)
    // A smooth scroll passes the slides between: only the one asked for is read out.
    if (index === this.asked && this.hasStatusTarget) {
      this.statusTarget.textContent = this.slideTargets[index].getAttribute("aria-label")
      this.asked = null
    }
    this.dispatch("change", { detail: { index } })
  }

  toggleDisabled(button, disabled) {
    if (!button) return
    if (disabled) button.setAttribute("aria-disabled", "true")
    else button.removeAttribute("aria-disabled")
  }
}
