import { Controller } from "@hotwired/stimulus"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"
import { prefersReducedMotion } from "lostcoords/ui/helpers/viewport"

// Any element with data-lc-carousel-show="<a carousel's id>" shows the slide its
// data-lc-carousel-index names (from 0) when pressed: a thumbnail that opens a photo viewer at its
// photo. One click listener on the document serves every carousel on the page.
const carousels = new Set()

function showFromElsewhere(event) {
  const opener = event.target.closest?.("[data-lc-carousel-show]")
  if (!opener) return
  const id = opener.getAttribute("data-lc-carousel-show")
  const index = Number.parseInt(opener.getAttribute("data-lc-carousel-index") ?? "0", 10) || 0
  for (const carousel of carousels) if (carousel.element.id === id) return carousel.jump(index)
}

// Arrows move inside these, so the carousel leaves them alone.
const typing = (element) =>
  element.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(element.tagName)

// lc_carousel. The viewport is a scroll-snap row, so a swipe or a trackpad is the browser's own;
// previous, next, the dots and the arrow keys scroll it by a slide. The current slide is the one
// most in view, which an IntersectionObserver on the viewport reports as slides cross it: nothing
// runs while it scrolls between them. The current dot is aria-current, previous and next are
// aria-disabled at the ends, the counter follows, a slide wholly out of view is inert, and each
// change dispatches lc-carousel:change with { index }. A change the reader asked for with a button
// or a key is read out ("2 of 5"); a swipe isn't.
//
// It opens at start, and jump() goes to a slide at once: in a dialog the same press opens, the row
// isn't laid out yet, so the slide waits for the observer's first answer once it is.
//
// A carousel that is a dialog's content takes the arrow keys from anywhere in the dialog, which
// has focus as it opens, not the carousel; and as the dialog opens (lc-dialog:open) the slide
// shown is read out, as a button or a key's would be. So is a slide that data-lc-carousel-show
// jumps to anywhere else on the page.
export default class extends Controller {
  static targets = ["viewport", "slide", "previous", "next", "dot", "counter", "status"]
  static values = { start: Number, counter: String }

  initialize() {
    this.keyed = (event) => this.key(event)
    this.opened = () => this.announce()
  }

  connect() {
    if (!carousels.size) document.addEventListener("click", showFromElsewhere)
    carousels.add(this)
    this.index = this.startValue
    this.dialog = this.element.closest("dialog")
    this.dialog?.addEventListener("keydown", this.keyed)
    this.dialog?.addEventListener("lc-dialog:open", this.opened)
    this.ratios = new Map()
    // The server renders the start slide as current; a refresh's morph keeps where the reader is.
    this.releases = [
      ...[...this.dotTargets, ...this.stepTargets].map((element) =>
        keepThroughMorph(element, ["aria-current", "aria-disabled"]),
      ),
      ...this.slideTargets.map((slide) => keepThroughMorph(slide, ["inert"])),
    ]
    this.observer = new IntersectionObserver((entries) => this.observed(entries), {
      root: this.viewportTarget,
      threshold: [0, 0.25, 0.5, 0.75, 1],
    })
    for (const slide of this.slideTargets) this.observer.observe(slide)
    if (this.index) {
      this.pending = this.index
      this.scrollPending()
    }
  }

  disconnect() {
    carousels.delete(this)
    if (!carousels.size) document.removeEventListener("click", showFromElsewhere)
    this.dialog?.removeEventListener("keydown", this.keyed)
    this.dialog?.removeEventListener("lc-dialog:open", this.opened)
    cancelAnimationFrame(this.announcing)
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

  // Left and right in the reading direction, anywhere in the carousel but a field. On a dot, focus
  // goes along to the next one.
  key(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return
    if ((event.key !== "ArrowLeft" && event.key !== "ArrowRight") || typing(event.target)) return
    event.preventDefault()
    const forward = (event.key === "ArrowRight") !== this.element.matches(":dir(rtl)")
    const target = this.show(this.index + (forward ? 1 : -1))
    if (this.dotTargets.includes(event.target)) this.dotTargets[target]?.focus()
  }

  // Reads out the slide shown, once the page has settled on it: a live region changed while its
  // dialog is still closed says nothing, so it is emptied and filled a frame later.
  announce() {
    if (!this.hasStatusTarget) return
    cancelAnimationFrame(this.announcing)
    this.statusTarget.textContent = ""
    this.announcing = requestAnimationFrame(() => {
      this.statusTarget.textContent = this.slideTargets[this.index].getAttribute("aria-label")
    })
  }

  // A refresh's morph leaves the counter as the reader has it.
  keep(event) {
    if (event.target === event.currentTarget) event.preventDefault()
  }

  clamp(index) {
    return Math.max(0, Math.min(index, this.slideTargets.length - 1))
  }

  // Scrolls the row so the slide starts at the viewport's start. Offsets are read in one go and
  // nothing is written before them. In right-to-left text the row scrolls to negative offsets,
  // which the slide's offset from the first slide already is. Returns the slide it goes to.
  show(index) {
    const slides = this.slideTargets
    const target = this.clamp(index)
    if (target === this.index) return target
    const left = slides[target].offsetLeft - slides[0].offsetLeft
    this.asked = target
    this.viewportTarget.scrollTo({ left, behavior: prefersReducedMotion() ? "instant" : "smooth" })
    return target
  }

  // Goes to a slide at once and reads it out, as it would for a button: a thumbnail pressed on the
  // page lands on its slide silently for the eye only. In a closed dialog the dialog's opening
  // reads it instead (the live region says nothing while the dialog is closed).
  jump(index) {
    this.pending = this.clamp(index)
    this.mark(this.pending)
    this.scrollPending()
    if (!this.dialog || this.dialog.open) this.announce()
  }

  // A row that isn't laid out (in a closed dialog) has no width to scroll yet.
  scrollPending() {
    if (this.pending == null || !this.viewportTarget.clientWidth) return false
    const slides = this.slideTargets
    const left = slides[this.pending].offsetLeft - slides[0].offsetLeft
    this.pending = null
    this.viewportTarget.scrollTo({ left, behavior: "instant" })
    return true
  }

  observed(entries) {
    for (const entry of entries)
      this.ratios.set(entry.target, entry.isIntersecting ? entry.intersectionRatio : 0)
    // The answers before a pending jump describe the row it leaves; the scroll brings new ones.
    if (this.pending != null && this.scrollPending()) return
    let best = this.index
    let most = -1
    let lost = false
    this.slideTargets.forEach((slide, index) => {
      const ratio = this.ratios.get(slide) ?? 0
      if (ratio > most + 0.001) {
        best = index
        most = ratio
      }
      const out = !(ratio > 0)
      if (out === slide.inert) return
      if (out && slide.contains(document.activeElement)) lost = true
      slide.inert = out
    })
    // Focus in a slide that left the view stays in the carousel, on the row.
    if (lost) this.viewportTarget.focus({ preventScroll: true })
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
    if (this.hasCounterTarget)
      this.counterTarget.textContent = this.counterValue.replace("%{index}", index + 1)
    // A smooth scroll passes the slides between: only the one asked for is read out.
    if (index === this.asked && this.hasStatusTarget) {
      this.statusTarget.textContent = this.slideTargets[index].getAttribute("aria-label")
      this.asked = null
    }
    this.dispatch("change", { cancelable: false, detail: { index } })
  }

  toggleDisabled(button, disabled) {
    if (!button) return
    if (disabled) button.setAttribute("aria-disabled", "true")
    else button.removeAttribute("aria-disabled")
  }
}
