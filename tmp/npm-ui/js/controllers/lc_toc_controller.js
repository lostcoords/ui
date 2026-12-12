import { LcController } from "../helpers/controller.js"
import { settleFocus } from "../helpers/focus.js"
import { host } from "../helpers/host.js"

const FAR = 1_000_000
const NUDGE = 0.01

const targetOf = (link) => document.getElementById(decodeURIComponent(link.hash.slice(1)))
const scrolls = (element) => /auto|scroll|overlay/.test(getComputedStyle(element).overflowY)
const clips = (element) => scrolls(element) || getComputedStyle(element).overflowY === "hidden"

export default class extends LcController {
  static attrs = { scroller: String, orientation: { type: String, default: "vertical" } }
  static on = { click: { "toc-link": "select" } }

  setup() {
    this.releases = new Map()
    this.syncLinks()
    this.keepAttributes(this.part("toc-indicator"), ["style"])
    this.keepAttributes(this.element, ["data-lc-stuck"])
    this.animate = false
    this.changed = () => {
      if (this.pending || this.waiting.size) return
      this.pending = true
      queueMicrotask(() => {
        this.pending = false
        if (this.observers) this.update()
      })
    }
    this.resized = () => {
      this.frame ||= requestAnimationFrame(() => {
        this.frame = null
        this.measure()
        this.observe()
      })
    }
    this.listen(window, "resize", this.resized, { passive: true })
    this.listen(window, "lc-snap-sheet:snap", this.resized)
    this.sizes = new ResizeObserver(() => this.measure())
    this.sizes.observe(this.element)
    this.rootSizes = new ResizeObserver(([entry]) => {
      if (entry.target.clientHeight !== this.height) this.resized()
    })
    this.members = new MutationObserver(() => this.syncLinks())
    this.members.observe(this.element, { childList: true, subtree: true })
    this.observe()
  }

  teardown() {
    this.members.disconnect()
    this.sizes.disconnect()
    this.rootSizes.disconnect()
    cancelAnimationFrame(this.frame)
    this.frame = null
    this.unobserve()
    for (const release of this.releases.values()) release()
  }

  get links() {
    return this.parts("toc-link")
  }

  syncLinks() {
    const links = this.links
    let changed = false
    for (const [link, release] of this.releases)
      if (!links.includes(link)) {
        release()
        this.releases.delete(link)
        changed = true
      }
    for (const link of links)
      if (!this.releases.has(link)) {
        this.releases.set(link, host.keep(link, ["aria-current"]))
        changed = true
      }
    if (changed && this.observers) this.relist()
  }

  relist() {
    if (this.relisting) return
    this.relisting = true
    queueMicrotask(() => {
      this.relisting = false
      if (this.abort.signal.aborted) return
      this.bars = null
      this.observe()
    })
  }

  select(event, link) {
    this.chosen = link
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const target = targetOf(link)
    if (!target) return
    if (!target.hasAttribute("tabindex") && target.tabIndex < 0) target.tabIndex = -1
    target.focus({ preventScroll: true })
    settleFocus()
  }

  findRoot(targets) {
    if (!this.scroller || !targets.length) return null
    for (let box = targets[0].parentElement; box && box !== document.body; box = box.parentElement)
      if (box.matches(this.scroller) && clips(box)) return box
    return null
  }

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

  observe() {
    this.unobserve()
    const targets = this.links.map(targetOf).filter(Boolean)
    const element = this.findRoot(targets)
    const root = element ?? document.documentElement
    this.sectionScroller = element
    const padding = Number.parseFloat(getComputedStyle(root).scrollPaddingTop) || 0
    const height = root.clientHeight
    this.height = height
    const region = (bottom) => ({
      root: element,
      rootMargin: `${FAR}px 0px ${bottom - height}px 0px`,
    })

    this.sections = this.links.flatMap((link) => {
      const target = targetOf(link)
      if (!target) return []
      const margin = Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0
      return [{ link, target, line: padding + margin + 4 }]
    })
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
    this.waiting = new Set(this.observers)
  }

  watchEnd(element, height) {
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
    const targets = this.links.map(targetOf).filter(Boolean)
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

    if (current && !this.bars?.has(current)) this.measure({ place: false })
    const bar = current ? this.bars.get(current) : null
    const scroll = current === this.current ? 0 : this.revealing(current)

    if (current !== this.current) {
      this.current = current
      for (const link of this.links) {
        if (link === current) link.setAttribute("aria-current", "location")
        else link.removeAttribute("aria-current")
      }
    }
    this.place(current, bar, { animate })
    if (scroll) scroll.box[this.horizontal ? "scrollLeft" : "scrollTop"] += scroll.by
  }

  measure({ place = true } = {}) {
    this.bars = new Map(this.links.map((link) => [link, this.barOf(link)]))
    let box = this.element.parentElement
    while (box && box !== document.body && box !== this.sectionScroller) {
      if (scrolls(box) && box.scrollHeight > box.clientHeight) break
      box = box.parentElement
    }
    this.sidebar = box && box !== document.body && box !== this.sectionScroller ? box : null
    if (place && this.current)
      this.place(this.current, this.bars.get(this.current), { animate: true })
  }

  get horizontal() {
    return this.orientation === "horizontal"
  }

  barOf(link) {
    if (!this.horizontal) return [link.offsetTop, link.offsetHeight]
    const end = link.offsetLeft + link.offsetWidth
    const rtl = getComputedStyle(this.element).direction === "rtl"
    return [rtl ? end - this.element.clientWidth : link.offsetLeft, link.offsetWidth]
  }

  place(link, bar, { animate }) {
    const indicator = this.part("toc-indicator")
    if (!indicator) return

    const style = indicator.style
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
      indicator.offsetWidth
      style.transition = ""
    }
  }

  revealing(link) {
    if (this.horizontal) return this.revealingInRow(link)
    const box = this.sidebar
    if (!link || !box) return 0

    const linkBox = link.getBoundingClientRect()
    const frame = box.getBoundingClientRect()
    if (linkBox.top < frame.top) return { box, by: linkBox.top - frame.top }
    if (linkBox.bottom > frame.bottom) return { box, by: linkBox.bottom - frame.bottom }
    return 0
  }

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
