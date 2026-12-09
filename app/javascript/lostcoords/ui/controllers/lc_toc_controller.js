import { Controller } from "@hotwired/stimulus"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"

// How far above the screen the observed regions reach: a section above it all is still above.
const FAR = 1_000_000
// Less than a layout unit (1/64px in Chromium and WebKit, 1/60px in Firefox): a region that ends this
// short of a line takes in what is strictly above the line.
const NUDGE = 0.01

const targetOf = (link) => document.getElementById(decodeURIComponent(link.hash.slice(1)))

// Marks the link to the section the reader has scrolled to with aria-current="location" and slides
// the indicator to it. A section is current once its top passes its own scroll margin, which is
// where a click on its link puts it.
//
// Nothing is measured as the page scrolls. IntersectionObservers say when the answer can change: a
// section's top passing its line (an observer per line, whose root is everything above it), a
// section's top passing the bottom of the screen, and the page reaching its end. Only then are the
// sections measured, when the layout is already done.
export default class extends Controller {
  static targets = ["link", "indicator"]

  connect() {
    // The server renders no current link, so a refresh's morph leaves the mark and the bar alone.
    this.releases = this.linkTargets.map((link) => keepThroughMorph(link, ["aria-current"]))
    if (this.hasIndicatorTarget)
      this.releases.push(keepThroughMorph(this.indicatorTarget, ["style"]))
    this.changed = () => {
      if (this.pending) return
      this.pending = true
      queueMicrotask(() => {
        this.pending = false
        if (this.observers) this.update()
      })
    }
    // A resize moves the lines: the screen's height and the scroll padding may change with it.
    this.resized = () => {
      this.frame ||= requestAnimationFrame(() => {
        this.frame = null
        this.observe()
        this.update()
      })
    }
    addEventListener("resize", this.resized, { passive: true })
    this.observe()
    this.update({ animate: false })
  }

  disconnect() {
    removeEventListener("resize", this.resized)
    cancelAnimationFrame(this.frame)
    this.frame = null
    this.unobserve()
    for (const release of this.releases) release()
  }

  // The last sections can't scroll up to the top, so at the end of the page the clicked one stays current.
  select(event) {
    this.chosen = event.currentTarget
  }

  // A section is current from where a click on its link puts it: under the page's scroll padding
  // (the sticky header) and its own scroll margin.
  observe() {
    this.unobserve()
    const root = document.documentElement
    const padding = Number.parseFloat(getComputedStyle(root).scrollPaddingTop) || 0
    // The regions are the screen's box (root.clientHeight tall) with its edges moved.
    const height = root.clientHeight
    const region = (bottom) => ({ rootMargin: `${FAR}px 0px ${bottom - height}px 0px` })

    this.sections = this.linkTargets.flatMap((link) => {
      const target = targetOf(link)
      if (!target) return []
      const margin = Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0
      return [{ link, target, line: padding + margin + 4 }]
    })
    const lines = Map.groupBy(this.sections, (section) => section.line)
    this.observers = [...lines].map(([line, sections]) =>
      this.watch(
        region(line),
        sections.map((section) => section.target),
      ),
    )
    // Above the bottom of the screen; and the page's end, a line 2px under it that the page's box
    // stops reaching.
    this.observers.push(
      this.watch(
        region(innerHeight - NUDGE),
        this.sections.map((section) => section.target),
      ),
    )
    const end = innerHeight + 2 + NUDGE
    this.observers.push(this.watch({ rootMargin: `${-end}px 0px ${end - height}px 0px` }, [root]))
  }

  watch(options, targets) {
    const observer = new IntersectionObserver(this.changed, options)
    for (const target of targets) observer.observe(target)
    return observer
  }

  unobserve() {
    for (const observer of this.observers ?? []) observer.disconnect()
    this.observers = null
  }

  update({ animate = true } = {}) {
    // A section rendered after the toc, or replaced, is looked for whenever the answer is.
    const targets = this.linkTargets.map(targetOf).filter(Boolean)
    const moved = targets.some((target, i) => target !== this.sections[i]?.target)
    if (moved || targets.length !== this.sections.length) this.observe()

    let current = null
    const tops = this.sections.map((section) => section.target.getBoundingClientRect().top)
    this.sections.forEach((section, i) => {
      if (tops[i] <= section.line) current = section.link
    })

    const root = document.scrollingElement ?? document.documentElement
    if (root.scrollTop > 0 && root.scrollTop + innerHeight >= root.scrollHeight - 2) {
      const visible = this.sections.filter((_, i) => tops[i] < innerHeight)
      const chosen = visible.find((section) => section.link === this.chosen)
      current = (chosen ?? visible.at(-1))?.link ?? current
    }
    if (current === this.current && !animate) return this.place(current, { animate })
    if (current === this.current) return

    this.current = current
    for (const link of this.linkTargets) {
      if (link === current) link.setAttribute("aria-current", "location")
      else link.removeAttribute("aria-current")
    }
    this.place(current, { animate })
    this.reveal(current)
  }

  place(link, { animate }) {
    if (!this.hasIndicatorTarget) return

    const style = this.indicatorTarget.style
    style.transition = animate ? "" : "none"
    if (link) {
      style.translate = `0 ${link.offsetTop}px`
      style.height = `${link.offsetHeight}px`
    }
    style.opacity = link ? "1" : "0"
    if (!animate) {
      this.indicatorTarget.offsetWidth
      style.transition = ""
    }
  }

  // Keeps the current link inside a scrolling sidebar without scrolling the page.
  reveal(link) {
    if (!link) return

    let box = this.element.parentElement
    while (box && box !== document.body) {
      const { overflowY } = getComputedStyle(box)
      if ((overflowY === "auto" || overflowY === "scroll") && box.scrollHeight > box.clientHeight)
        break
      box = box.parentElement
    }
    if (!box || box === document.body) return

    const linkBox = link.getBoundingClientRect()
    const frame = box.getBoundingClientRect()
    if (linkBox.top < frame.top) box.scrollTop -= frame.top - linkBox.top
    else if (linkBox.bottom > frame.bottom) box.scrollTop += linkBox.bottom - frame.bottom
  }
}
