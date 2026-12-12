import { LcController } from "lostcoords/ui/helpers/controller"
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
export default class extends LcController {
  static attrs = { start: Number, counter: String }
  static on = {
    click: { "carousel-previous": "previous", "carousel-next": "next", "carousel-dot": "go" },
    keydown: { "": "key" },
  }

  setup() {
    if (!carousels.size) document.addEventListener("click", showFromElsewhere)
    carousels.add(this)
    this.index = this.start
    this.dialog = this.element.closest("dialog")
    if (this.dialog) {
      this.listen(this.dialog, "keydown", (event) => this.key(event))
      this.listen(this.dialog, "lc-dialog:open", () => this.announce())
    }
    // A refresh's morph writes the server's counter back, and the reader's slide goes in again.
    this.listen(document, "lc:arrive", ({ detail }) => detail.kind === "morph" && this.count())
    this.ratios = new Map()
    // The server renders the start slide as current; a refresh's morph keeps where the reader is.
    this.keepAttributes([...this.dots, ...this.steps], ["aria-current", "aria-disabled"])
    this.keepAttributes(this.slides, ["inert"])
    this.observer = new IntersectionObserver((entries) => this.observed(entries), {
      root: this.viewport,
      threshold: [0, 0.25, 0.5, 0.75, 1],
    })
    for (const slide of this.slides) this.observer.observe(slide)
    if (this.index) {
      this.pending = this.index
      this.scrollPending()
    }
  }

  teardown() {
    carousels.delete(this)
    if (!carousels.size) document.removeEventListener("click", showFromElsewhere)
    cancelAnimationFrame(this.announcing)
    this.observer.disconnect()
  }

  get viewport() {
    return this.part("carousel-viewport")
  }

  get slides() {
    return this.parts("carousel-slide")
  }

  get dots() {
    return this.parts("carousel-dot")
  }

  get steps() {
    return [this.part("carousel-previous"), this.part("carousel-next")].filter(Boolean)
  }

  previous() {
    this.show(this.index - 1)
  }

  next() {
    this.show(this.index + 1)
  }

  go(_event, dot) {
    this.show(this.dots.indexOf(dot))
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
    const dots = this.dots
    if (dots.includes(event.target)) dots[target]?.focus()
  }

  // Reads out the slide shown, once the page has settled on it: a live region changed while its
  // dialog is still closed says nothing, so it is emptied and filled a frame later.
  announce() {
    const status = this.part("carousel-status")
    if (!status) return
    cancelAnimationFrame(this.announcing)
    status.textContent = ""
    this.announcing = requestAnimationFrame(() => {
      status.textContent = this.slides[this.index].getAttribute("aria-label")
    })
  }

  // The counter says which slide is shown, out of the server's "%{index}" template.
  count() {
    const counter = this.part("carousel-counter")
    const text = this.counter.replace("%{index}", this.index + 1)
    if (counter && counter.textContent !== text) counter.textContent = text
  }

  clamp(index) {
    return Math.max(0, Math.min(index, this.slides.length - 1))
  }

  // Scrolls the row so the slide starts at the viewport's start. Offsets are read in one go and
  // nothing is written before them. In right-to-left text the row scrolls to negative offsets,
  // which the slide's offset from the first slide already is. Returns the slide it goes to.
  show(index) {
    const slides = this.slides
    const target = this.clamp(index)
    if (target === this.index) return target
    const left = slides[target].offsetLeft - slides[0].offsetLeft
    this.asked = target
    this.viewport.scrollTo({ left, behavior: prefersReducedMotion() ? "instant" : "smooth" })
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
    if (this.pending == null || !this.viewport.clientWidth) return false
    const slides = this.slides
    const left = slides[this.pending].offsetLeft - slides[0].offsetLeft
    this.pending = null
    this.viewport.scrollTo({ left, behavior: "instant" })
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
    this.slides.forEach((slide, index) => {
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
    if (lost) this.viewport.focus({ preventScroll: true })
    if (most > 0) this.mark(best)
  }

  mark(index) {
    if (index === this.index) return
    this.index = index
    this.dots.forEach((dot, i) => {
      if (i === index) dot.setAttribute("aria-current", "true")
      else dot.removeAttribute("aria-current")
    })
    this.toggleDisabled(this.part("carousel-previous"), index === 0)
    this.toggleDisabled(this.part("carousel-next"), index === this.slides.length - 1)
    this.count()
    // A smooth scroll passes the slides between: only the one asked for is read out.
    const status = this.part("carousel-status")
    if (index === this.asked && status) {
      status.textContent = this.slides[index].getAttribute("aria-label")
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
