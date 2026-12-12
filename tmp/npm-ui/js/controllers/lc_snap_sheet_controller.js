import { LcController } from "../helpers/controller.js"
import { landing, pace, rubberBand, trackDrag } from "../helpers/drag.js"
import { isDrawnAsSheet } from "../helpers/snap_sheet.js"

const RUBBER_ROOM = 120

export default class extends LcController {
  static attrs = { rests: { type: String, default: "peek half full" } }
  static on = {
    click: { "snap-sheet-handle": "cycle" },
    keydown: { "snap-sheet-handle": "key" },
    focusin: { "": "reveal" },
    transitionrun: { "": "onSlide" },
    transitionend: { "": "onSlide" },
    transitioncancel: { "": "onSlide" },
    "lc-snap-sheet:settle": { "": "asked" },
  }

  setup() {
    this.slides = 0
    this.listen(document, "lc:leave", (event) => this.handOn(event))
    this.keepAttributes(this.element, "data-snap")
    this.stopDrag = trackDrag(this.element, {
      enabled: () => isDrawnAsSheet(this.element),
      owns: ({ target }) => this.owns(target),
      claims: (move) => this.claims(move),
      grip: (event) => this.part("snap-sheet-handle")?.contains(event.target) ?? false,
      start: () => this.startDrag(),
      move: (dy) => this.follow(dy),
      end: (velocity) => this.release(velocity),
    })
  }

  teardown() {
    this.stopDrag()
    this.drag = null
  }

  get names() {
    return this.rests.split(/\s+/)
  }

  get snap() {
    return this.element.dataset.snap
  }

  cycle() {
    const names = this.names
    this.settle(names[(names.indexOf(this.snap) + 1) % names.length])
    this.announce()
  }

  key(event) {
    const names = this.names
    const at = names.indexOf(this.snap)
    const to = {
      ArrowUp: () => names[at + 1],
      ArrowDown: () => names[at - 1],
      Home: () => names[0],
      End: () => names.at(-1),
    }[event.key]
    if (!to) return
    event.preventDefault()
    if (!to()) return
    this.settle(to())
    this.announce()
  }

  announce() {
    const handle = this.part("snap-sheet-handle")
    if (!handle) return
    const label = handle.dataset[`label${this.snap[0].toUpperCase()}${this.snap.slice(1)}`]
    import("../helpers/announce.js").then(({ announce }) => announce(label))
  }

  reveal({ target }) {
    if (!isDrawnAsSheet(this.element) || !this.#inBody(target)) return
    const highest = this.names.at(-1)
    if (this.snap !== highest && target.tabIndex >= 0 && target.matches(":focus-visible"))
      this.settle(highest)
  }

  asked({ detail }) {
    this.settle({ params: detail })
  }

  settle(snapOrEvent) {
    const params = typeof snapOrEvent === "string" ? null : (snapOrEvent?.params ?? {})
    const snap = params ? params.snap : snapOrEvent
    if (!this.names.includes(snap)) return
    if (params) {
      const from = params.from && String(params.from).split(/\s+/)
      if (!isDrawnAsSheet(this.element) || (from && !from.includes(this.snap))) return
    }

    this.element.style.removeProperty("--lc-duration-sheet")
    this.place(snap)
  }

  place(snap) {
    const style = this.element.style
    this.element.dataset.snap = snap
    this.part("snap-sheet-handle")?.setAttribute("aria-expanded", String(snap !== this.names[0]))
    style.transform = ""
    style.transition = ""
    this.dispatch("snap", { cancelable: false, detail: { snap } })
  }

  handOn({ detail: { kind, incoming, renderMethod } }) {
    if (kind !== "render" || renderMethod === "morph") return
    if (!this.element.id || !isDrawnAsSheet(this.element)) return
    const next = incoming.querySelector(`#${CSS.escape(this.element.id)}`)
    if (!next?.classList.contains("lc-snap-sheet")) return
    const moving = this.slides > 0 || this.drag
    const from = moving ? `${this.visibleHeight()}px` : `var(--_lc-snap-sheet-${this.snap})`
    next.style.setProperty("--_lc-snap-sheet-from", from)
  }

  onSlide(event) {
    if (event.target !== this.element || event.propertyName !== "transform") return
    this.slides = Math.max(0, this.slides + (event.type === "transitionrun" ? 1 : -1))
    if (this.slides > 0) return
    this.element.style.removeProperty("--lc-duration-sheet")
    this.element.style.removeProperty("--_lc-snap-sheet-from")
  }

  owns(target) {
    return this.snap !== this.names.at(-1) || !this.#inBody(target)
  }

  claims({ dy, target }) {
    return this.owns(target) || (dy > 0 && this.part("snap-sheet-body").scrollTop <= 0)
  }

  #inBody(target) {
    return this.part("snap-sheet-body")?.contains(target)
  }

  startDrag() {
    this.drag = { moved: false, from: this.snap }
  }

  measure() {
    const { element } = this
    const probes = this.names.map((snap) => {
      const probe = document.createElement("div")
      probe.style.cssText = `position: absolute; visibility: hidden; block-size: var(--_lc-snap-sheet-${snap}, var(--lc-snap-sheet-${snap}, 0px))`
      return probe
    })
    element.append(...probes)
    const rests = probes.map((probe, index) => ({
      snap: this.names[index],
      height: probe.getBoundingClientRect().height,
    }))
    const height = element.offsetHeight
    const visible = height - this.slid()
    for (const probe of probes) probe.remove()

    element.style.removeProperty("--lc-duration-sheet")
    element.style.transition = "none"
    Object.assign(this.drag, { rests, height, visible, shown: visible, moved: true })
  }

  follow(dy) {
    if (dy === 0 && !this.drag.moved) return
    if (!this.drag.moved) this.measure()
    const { rests, height, visible } = this.drag
    const shown = rubberBand(visible - dy, {
      min: rests[0].height,
      max: rests.at(-1).height,
      room: RUBBER_ROOM,
    })
    this.drag.shown = shown
    this.element.style.transform = `translateY(${height - shown}px)`
  }

  release(velocity) {
    const { moved, rests, from, shown: visible } = this.drag
    this.drag = null
    if (!moved) return
    const target = landing(
      rests,
      rests.find((rest) => rest.snap === from),
      visible,
      velocity,
    )
    const toward = Math.sign(visible - target.height) === Math.sign(velocity)
    pace(this.element, visible - target.height, toward ? velocity : 0)
    this.place(target.snap)
    this.announce()
  }

  slid() {
    const transform = getComputedStyle(this.element).transform
    return transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42
  }

  visibleHeight() {
    return this.element.offsetHeight - this.slid()
  }
}
