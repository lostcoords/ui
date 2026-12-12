import { Controller } from "@hotwired/stimulus"
import { settleFocus } from "lostcoords/ui/helpers/focus"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"

// How far above the screen the observed regions reach: a section above it all is still above.
const FAR = 1_000_000
// Less than a layout unit (1/64px in Chromium and WebKit, 1/60px in Firefox): a region that ends this
// short of a line takes in what is strictly above the line.
const NUDGE = 0.01

const targetOf = (link) => document.getElementById(decodeURIComponent(link.hash.slice(1)))
const scrolls = (element) => /auto|scroll|overlay/.test(getComputedStyle(element).overflowY)
// A box that clips scrolls for a script and a jump to an anchor, if not for the reader.
const clips = (element) => scrolls(element) || getComputedStyle(element).overflowY === "hidden"

// Marks the link to the section the reader has scrolled to with aria-current="location" and slides
// the indicator to it. A section is current once its top passes its own scroll margin, which is
// where a click on its link puts it.
//
// The sections scroll with the page, or with the element root (a CSS selector) names: the nearest
// element around them that matches it and scrolls, so a list that scrolls in a sheet on phones and
// in a panel on desktops names both. An element that clips (overflow: hidden) scrolls too, as
// lc_snap_sheet's body does below its highest rest: a script and a link's jump move it. The toc
// looks again whenever a snap sheet settles (lc-snap-sheet:snap), as the element that scrolls
// changes with it. A link added to the list later, streamed in or rendered by a script, is
// followed as soon as it connects.
//
// Horizontal (orientation: :horizontal), the list is a row that scrolls sideways, with an
// underline that slides under the current link, and the row scrolls to keep that link in view.
//
// Nothing is measured as the page scrolls, or when the sections move. IntersectionObservers answer
// every question, as part of the browser's own layout: a section's top past its line (an observer
// per line, whose root is everything above it), a section's top above the bottom of the scroller,
// the scroller at its end, and a sticky toc stuck at its edge (data-lc-stuck). Their callbacks run
// after other scripts may have changed the page (a list that grew, a frame marked busy), so a
// measurement there would lay the page out again; the controller keeps what each entry says
// instead. The links are measured, for the indicator and a scrolling sidebar, when the toc's own
// size changes: a ResizeObserver's callback, right after the browser has laid the page out.
export default class extends Controller {
  static targets = ["link", "indicator"]
  static values = { root: String, orientation: { type: String, default: "vertical" } }

  connect() {
    this.connected = true
    // The server renders no current link, so a refresh's morph leaves the mark and the bar alone.
    this.releases = new Map(
      this.linkTargets.map((link) => [link, keepThroughMorph(link, ["aria-current"])]),
    )
    this.releaseIndicator = this.hasIndicatorTarget
      ? keepThroughMorph(this.indicatorTarget, ["style"])
      : null
    this.releaseSelf = keepThroughMorph(this.element, ["data-lc-stuck"])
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
    // A resize moves the lines: the screen's height and the scroll padding may change with it,
    // whether the sidebar scrolls, and which element scrolls the sections.
    this.resized = () => {
      this.frame ||= requestAnimationFrame(() => {
        this.frame = null
        this.measure()
        this.observe()
      })
    }
    addEventListener("resize", this.resized, { passive: true })
    addEventListener("lc-snap-sheet:snap", this.resized)
    this.sizes = new ResizeObserver(() => this.measure())
    this.sizes.observe(this.element)
    // A scroller that changes height without the window (a sheet pulled up) moves its lines too.
    this.rootSizes = new ResizeObserver(([entry]) => {
      if (entry.target.clientHeight !== this.height) this.resized()
    })
    this.observe()
  }

  disconnect() {
    this.connected = false
    this.sizes.disconnect()
    this.rootSizes.disconnect()
    removeEventListener("resize", this.resized)
    removeEventListener("lc-snap-sheet:snap", this.resized)
    cancelAnimationFrame(this.frame)
    this.frame = null
    this.unobserve()
    for (const release of this.releases.values()) release()
    this.releaseIndicator?.()
    this.releaseSelf()
  }

  // Stimulus reports the links rendered with the toc before connect(), and all of them again
  // after disconnect(): only one added or removed in between changes the list.
  linkTargetConnected(link) {
    if (!this.connected) return
    this.releases.set(link, keepThroughMorph(link, ["aria-current"]))
    this.relist()
  }

  linkTargetDisconnected(link) {
    if (!this.connected) return
    this.releases.get(link)?.()
    this.releases.delete(link)
    this.relist()
  }

  // A stream that appends twenty links looks again once.
  relist() {
    if (this.relisting) return
    this.relisting = true
    queueMicrotask(() => {
      this.relisting = false
      if (!this.connected) return
      this.bars = null
      this.observe()
    })
  }

  // The last sections can't scroll up to the top, so at the end of the page the clicked one stays
  // current. Focus moves to the section, as a skip link's does (and Turbo's same-page visit's), so
  // reading and Tab go on from there; the browser's own scroll to it is left as it is. The section
  // shows no ring after a tap or a click (settleFocus), as a skip link's doesn't.
  select(event) {
    this.chosen = event.currentTarget
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const target = targetOf(event.currentTarget)
    if (!target) return
    if (!target.hasAttribute("tabindex") && target.tabIndex < 0) target.tabIndex = -1
    target.focus({ preventScroll: true })
    settleFocus()
  }

  // The element that scrolls the sections: root's nearest match around the first one that
  // scrolls, or the page.
  findRoot(targets) {
    if (!this.rootValue || !targets.length) return null
    for (let box = targets[0].parentElement; box && box !== document.body; box = box.parentElement)
      if (box.matches(this.rootValue) && clips(box)) return box
    return null
  }

  // The sticky element the toc is, or sits in, below the scroller.
  findSticky(root) {
    for (
      let box = this.element;
      box && box !== root && box !== document.body;
      box = box.parentElement
    ) {
      const style = getComputedStyle(box)
      if (style.position === "sticky") return { box, top: Number.parseFloat(style.top) }
    }
    return null
  }

  // A section is current from where a click on its link puts it: under the scroller's scroll
  // padding (the sticky header) and its own scroll margin.
  observe() {
    this.unobserve()
    const targets = this.linkTargets.map(targetOf).filter(Boolean)
    const element = this.findRoot(targets)
    const root = element ?? document.documentElement
    this.root = element
    const padding = Number.parseFloat(getComputedStyle(root).scrollPaddingTop) || 0
    // The regions are the scroller's box (root.clientHeight tall) with its edges moved.
    const height = root.clientHeight
    this.height = height
    const region = (bottom) => ({
      root: element,
      rootMargin: `${FAR}px 0px ${bottom - height}px 0px`,
    })

    this.sections = this.linkTargets.flatMap((link) => {
      const target = targetOf(link)
      if (!target) return []
      const margin = Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0
      return [{ link, target, line: padding + margin + 4 }]
    })
    // What each observer last said: the sections past their line, the sections above the bottom of
    // the scroller, and whether it is scrolled to its end.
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
    this.observers.push(
      this.watch(region((element ? height : innerHeight) - NUDGE), targets, this.onScreen),
    )
    this.observers.push(...this.watchEnd(element, height))
    this.watchStuck(element)
    if (element !== this.watchedRoot) {
      this.rootSizes.disconnect()
      if (element) this.rootSizes.observe(element)
      this.watchedRoot = element
    }
    // Each observer says where all its elements are once; the first answer waits for all of them.
    this.waiting = new Set(this.observers)
  }

  // The end: a line 2px under the scroller that its content stops reaching, once it has scrolled at
  // all. For the page, the content is the page's box. For an element, it is its children: the last
  // one's bottom, short of the padding and its margin under it, against that line, and the first
  // one's top against where it rests, short of the padding and its margin above it.
  watchEnd(element, height) {
    // A line at, and everything above, a height down the scroller.
    const line = (at) => ({ root: element, rootMargin: `${-at}px 0px ${at - height}px 0px` })
    const above = (at) => ({ root: element, rootMargin: `${FAR}px 0px ${at - height}px 0px` })
    if (!element) {
      const end = innerHeight + 2 + NUDGE
      return [
        this.watch(line(end), [document.documentElement], null, (entry) => {
          this.atEnd = !entry.isIntersecting && entry.boundingClientRect.top < 0
        }),
      ]
    }
    const first = element.firstElementChild
    const last = element.lastElementChild
    if (!first) return []
    const style = getComputedStyle(element)
    const px = (value) => Number.parseFloat(value) || 0
    const end =
      height - px(style.paddingBottom) - px(getComputedStyle(last).marginBottom) + 2 + NUDGE
    const start = px(style.paddingTop) + px(getComputedStyle(first).marginTop) - 0.5
    let ended = false
    let scrolled = false
    return [
      this.watch(line(end), [last], null, (entry) => {
        ended = !entry.isIntersecting && entry.boundingClientRect.top < entry.rootBounds.top
        this.atEnd = ended && scrolled
      }),
      this.watch(above(start), [first], null, (entry) => {
        scrolled = entry.isIntersecting
        this.atEnd = ended && scrolled
      }),
    ]
  }

  // A sticky toc is stuck once it stops at its inset, which a scroller counts from inside its
  // padding: then its top sits a pixel above a region that starts a pixel under that line and
  // reaches far down and sideways, so it is no longer wholly in.
  watchStuck(element) {
    const sticky = this.findSticky(element)
    if (!sticky || Number.isNaN(sticky.top)) {
      this.element.removeAttribute("data-lc-stuck")
      return
    }
    const scroller = element?.contains(sticky.box) ? element : null
    const inset =
      sticky.top + (scroller ? Number.parseFloat(getComputedStyle(scroller).paddingTop) || 0 : 0)
    this.stuck = new IntersectionObserver(
      ([entry]) => this.element.toggleAttribute("data-lc-stuck", entry.intersectionRatio < 1),
      {
        root: scroller,
        rootMargin: `${-(inset + 1)}px ${FAR}px ${FAR}px ${FAR}px`,
        threshold: 1,
      },
    )
    this.stuck.observe(sticky.box)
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
    if (!targets.length) queueMicrotask(() => this.waiting?.delete(observer))
    return observer
  }

  unobserve() {
    for (const observer of this.observers ?? []) observer.disconnect()
    this.observers = null
    this.stuck?.disconnect()
    this.stuck = null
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
    if (scroll) scroll.box[this.horizontal ? "scrollLeft" : "scrollTop"] += scroll.by
  }

  // Where each link sits in the toc, and what scrolls it, if anything does: never the sections'
  // own scroller, which a sticky toc inside it stays in view of anyway.
  measure({ place = true } = {}) {
    this.bars = new Map(this.linkTargets.map((link) => [link, this.barOf(link)]))
    let box = this.element.parentElement
    while (box && box !== document.body && box !== this.root) {
      if (scrolls(box) && box.scrollHeight > box.clientHeight) break
      box = box.parentElement
    }
    this.scroller = box && box !== document.body && box !== this.root ? box : null
    if (place && this.current)
      this.place(this.current, this.bars.get(this.current), { animate: true })
  }

  get horizontal() {
    return this.orientationValue === "horizontal"
  }

  // Where the indicator goes for a link, and how long: down the column, or along the row from the
  // inline start, which is the right edge in right-to-left text.
  barOf(link) {
    if (!this.horizontal) return [link.offsetTop, link.offsetHeight]
    const end = link.offsetLeft + link.offsetWidth
    const rtl = getComputedStyle(this.element).direction === "rtl"
    return [rtl ? end - this.element.clientWidth : link.offsetLeft, link.offsetWidth]
  }

  place(link, bar, { animate }) {
    if (!this.hasIndicatorTarget) return

    const style = this.indicatorTarget.style
    style.transition = animate ? "" : "none"
    if (bar && this.horizontal) {
      style.translate = `${bar[0]}px 0`
      style.width = `${bar[1]}px`
    } else if (bar) {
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
    if (this.horizontal) return this.revealingInRow(link)
    const box = this.scroller
    if (!link || !box) return 0

    const linkBox = link.getBoundingClientRect()
    const frame = box.getBoundingClientRect()
    if (linkBox.top < frame.top) return { box, by: linkBox.top - frame.top }
    if (linkBox.bottom > frame.bottom) return { box, by: linkBox.bottom - frame.bottom }
    return 0
  }

  // A row that scrolls sideways keeps the current link in view: the row's own scroll.
  revealingInRow(link) {
    const row = this.element
    if (!link || row.scrollWidth <= row.clientWidth) return 0
    const box = link.getBoundingClientRect()
    const frame = row.getBoundingClientRect()
    if (box.left < frame.left) return { box: row, by: box.left - frame.left }
    if (box.right > frame.right) return { box: row, by: box.right - frame.right }
    return 0
  }
}
