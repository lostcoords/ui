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
// Nothing is measured as the page scrolls, or when the sections move. IntersectionObservers answer
// every question, as part of the browser's own layout: a section's top past its line (an observer
// per line, whose root is everything above it), a section's top above the bottom of the screen,
// and the page at its end. Their callbacks run after other scripts may have changed the page (a
// list that grew, a frame marked busy), so a measurement there would lay the page out again; the
// controller keeps what each entry says instead. The links are measured, for the indicator and a
// scrolling sidebar, when the toc's own size changes: a ResizeObserver's callback, right after the
// browser has laid the page out.
export default class extends Controller {
  static targets = ["link", "indicator"]

  connect() {
    // The server renders no current link, so a refresh's morph leaves the mark and the bar alone.
    this.releases = this.linkTargets.map((link) => keepThroughMorph(link, ["aria-current"]))
    if (this.hasIndicatorTarget)
      this.releases.push(keepThroughMorph(this.indicatorTarget, ["style"]))
    // The first answer places the bar where it belongs, without sliding it there.
    this.animate = false
    this.changed = () => {
      if (this.pending || this.waiting.size) return
      this.pending = true
      queueMicrotask(() => {
        this.pending = false
        if (this.observers) this.update()
      })
    }
    // A resize moves the lines: the screen's height and the scroll padding may change with it, and
    // whether the sidebar scrolls.
    this.resized = () => {
      this.frame ||= requestAnimationFrame(() => {
        this.frame = null
        this.measure()
        this.observe()
      })
    }
    addEventListener("resize", this.resized, { passive: true })
    this.sizes = new ResizeObserver(() => this.measure())
    this.sizes.observe(this.element)
    this.observe()
  }

  disconnect() {
    this.sizes.disconnect()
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
    const targets = this.sections.map((section) => section.target)
    // What each observer last said: the sections past their line, the sections above the bottom of
    // the screen, and whether the page is scrolled to its end.
    this.past = new Set()
    this.onScreen = new Set()
    this.atEnd = false
    const lines = Map.groupBy(this.sections, (section) => section.line)
    this.observers = [...lines].map(([line, sections]) =>
      this.watch(
        region(line),
        sections.map((section) => section.target),
        this.past,
      ),
    )
    this.observers.push(this.watch(region(innerHeight - NUDGE), targets, this.onScreen))
    // The page's end: a line 2px under the screen that the page's box stops reaching, once it has
    // scrolled at all.
    const end = innerHeight + 2 + NUDGE
    this.observers.push(
      this.watch({ rootMargin: `${-end}px 0px ${end - height}px 0px` }, [root], null, (entry) => {
        this.atEnd = !entry.isIntersecting && entry.boundingClientRect.top < 0
      }),
    )
    // Each observer says where all its elements are once; the first answer waits for all of them.
    this.waiting = new Set(this.observers)
  }

  watch(options, targets, inside, note) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (note) note(entry)
        else if (entry.isIntersecting) inside.add(entry.target)
        else inside.delete(entry.target)
      }
      this.waiting.delete(observer)
      this.changed()
    }, options)
    for (const target of targets) observer.observe(target)
    return observer
  }

  unobserve() {
    for (const observer of this.observers ?? []) observer.disconnect()
    this.observers = null
  }

  update() {
    // A section rendered after the toc, or replaced, is looked for whenever the answer is; the new
    // observers answer for it.
    const targets = this.linkTargets.map(targetOf).filter(Boolean)
    const moved = targets.some((target, i) => target !== this.sections[i]?.target)
    if (moved || targets.length !== this.sections.length) return this.observe()

    let current = null
    for (const section of this.sections) if (this.past.has(section.target)) current = section.link
    if (this.atEnd) {
      const visible = this.sections.filter((section) => this.onScreen.has(section.target))
      const chosen = visible.find((section) => section.link === this.chosen)
      current = (chosen ?? visible.at(-1))?.link ?? current
    }
    const animate = this.animate
    this.animate = true
    if (current === this.current && animate) return

    // Every read before the first write: where the bar goes, and how far a scrolling sidebar moves.
    if (current && !this.bars?.has(current)) this.measure({ place: false })
    const bar = current ? this.bars.get(current) : null
    const scroll = current === this.current ? 0 : this.revealing(current)

    if (current !== this.current) {
      this.current = current
      for (const link of this.linkTargets) {
        if (link === current) link.setAttribute("aria-current", "location")
        else link.removeAttribute("aria-current")
      }
    }
    this.place(current, bar, { animate })
    if (scroll) scroll.box.scrollTop += scroll.by
  }

  // Where each link sits in the toc, and what scrolls it, if anything does.
  measure({ place = true } = {}) {
    this.bars = new Map(this.linkTargets.map((link) => [link, [link.offsetTop, link.offsetHeight]]))
    let box = this.element.parentElement
    while (box && box !== document.body) {
      const { overflowY } = getComputedStyle(box)
      if ((overflowY === "auto" || overflowY === "scroll") && box.scrollHeight > box.clientHeight)
        break
      box = box.parentElement
    }
    this.scroller = box && box !== document.body ? box : null
    if (place && this.current)
      this.place(this.current, this.bars.get(this.current), { animate: true })
  }

  place(link, bar, { animate }) {
    if (!this.hasIndicatorTarget) return

    const style = this.indicatorTarget.style
    style.transition = animate ? "" : "none"
    if (bar) {
      style.translate = `0 ${bar[0]}px`
      style.height = `${bar[1]}px`
    }
    style.opacity = link ? "1" : "0"
    if (!animate) {
      this.indicatorTarget.offsetWidth
      style.transition = ""
    }
  }

  // How far to scroll a scrolling sidebar to keep the current link inside it, without scrolling
  // the page.
  revealing(link) {
    const box = this.scroller
    if (!link || !box) return 0

    const linkBox = link.getBoundingClientRect()
    const frame = box.getBoundingClientRect()
    if (linkBox.top < frame.top) return { box, by: linkBox.top - frame.top }
    if (linkBox.bottom > frame.bottom) return { box, by: linkBox.bottom - frame.bottom }
    return 0
  }
}
