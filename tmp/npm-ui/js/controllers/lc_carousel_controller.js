import { LcController } from "../helpers/controller.js"
import { prefersReducedMotion } from "../helpers/viewport.js"

const carousels = new Set()

function showFromElsewhere(event) {
  const opener = event.target.closest?.("[data-lc-carousel-show]")
  if (!opener) return
  const id = opener.getAttribute("data-lc-carousel-show")
  const index = Number.parseInt(opener.getAttribute("data-lc-carousel-index") ?? "0", 10) || 0
  for (const carousel of carousels) if (carousel.element.id === id) return carousel.jump(index)
}

const typing = (element) =>
  element.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(element.tagName)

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
    this.listen(document, "lc:arrive", ({ detail }) => detail.kind === "morph" && this.count())
    this.ratios = new Map()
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

  announce() {
    const status = this.part("carousel-status")
    if (!status) return
    cancelAnimationFrame(this.announcing)
    status.textContent = ""
    this.announcing = requestAnimationFrame(() => {
      status.textContent = this.slides[this.index].getAttribute("aria-label")
    })
  }

  count() {
    const counter = this.part("carousel-counter")
    const text = this.counter.replace("%{index}", this.index + 1)
    if (counter && counter.textContent !== text) counter.textContent = text
  }

  clamp(index) {
    return Math.max(0, Math.min(index, this.slides.length - 1))
  }

  show(index) {
    const slides = this.slides
    const target = this.clamp(index)
    if (target === this.index) return target
    const left = slides[target].offsetLeft - slides[0].offsetLeft
    this.asked = target
    this.viewport.scrollTo({ left, behavior: prefersReducedMotion() ? "instant" : "smooth" })
    return target
  }

  jump(index) {
    this.pending = this.clamp(index)
    this.mark(this.pending)
    this.scrollPending()
    if (!this.dialog || this.dialog.open) this.announce()
  }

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
