import { LcController } from "lostcoords/ui/helpers/controller"
import { landing, pace, rubberBand, trackDrag } from "lostcoords/ui/helpers/drag"
import { keyboardInset, scrollClear, watchKeyboard } from "lostcoords/ui/helpers/keyboard"
import { isDrawnAsSheet } from "lostcoords/ui/helpers/snap_sheet"

// How far a drag can stretch the sheet past its highest rest or press it under its lowest, however
// far the finger goes. The surface goes on under its bottom edge (snap-sheet.css), so the stretch
// shows more sheet and never the page.
const STRETCH = 56

// lc_snap_sheet: a sheet that stays on a phone's screen and rests at named heights, such as a list
// over a map. The stylesheet owns every rest and the motion between them: the element shows its
// rest in data-snap, and each rest's visible height is a custom property, --lc-snap-sheet-<rest>.
// This follows the finger and picks where to land, with lc_sheet's gesture: the first move decides
// whether a drag belongs to the sheet or to its scrolling body, and a release carries the finger's
// speed into the nearest rest. It dispatches lc-snap-sheet:snap with { snap }. While a field in it
// has the on-screen keyboard, it stands on the keyboard, no taller than what that leaves (lift).
export default class extends LcController {
  // The rests, lowest first.
  static attrs = { rests: { type: String, default: "peek half full" } }
  static on = {
    click: { "snap-sheet-handle": "cycle" },
    keydown: { "snap-sheet-handle": "key" },
    focusin: { "": "reveal" },
    focusout: { "": "left" },
    transitionrun: { "": "onSlide" },
    transitionend: { "": "onSlide" },
    transitioncancel: { "": "onSlide" },
    // settleSheet (helpers/snap_sheet) asks from a script as the action does from markup.
    "lc-snap-sheet:settle": { "": "asked" },
  }

  setup() {
    this.slides = 0
    this.listen(document, "lc:leave", (event) => this.handOn(event))
    // A refresh keeps the rest the visitor chose.
    this.keepAttributes(this.element, "data-snap")
    this.stopDrag = trackDrag(this.element, {
      enabled: () => isDrawnAsSheet(this.element),
      owns: ({ target }) => this.owns(target),
      claims: (move) => this.claims(move),
      // A mouse drags by the handle only; the body keeps its clicks and text selection.
      grip: (event) => this.part("snap-sheet-handle")?.contains(event.target) ?? false,
      start: () => this.startDrag(),
      move: (dy) => this.follow(dy),
      end: (velocity) => this.release(velocity),
    })
    this.stopKeyboard = watchKeyboard((inset) => this.lift(inset))
  }

  teardown() {
    this.stopDrag()
    this.stopKeyboard()
    this.drag = null
  }

  get names() {
    return this.rests.split(/\s+/)
  }

  get snap() {
    return this.element.dataset.snap
  }

  // A tap on the handle, or Enter or Space on it, steps up through the rests and back to the lowest.
  cycle() {
    const names = this.names
    this.settle(names[(names.indexOf(this.snap) + 1) % names.length])
    this.announce()
  }

  // The arrow keys step between the rests and stop at the ends, and Home and End go to the lowest
  // and the highest: a drag has a keyboard equivalent that moves one rest at a time.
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

  // Says the rest the visitor chose, as a drag, the handle or a key does, in the page's language.
  // A script's settle() is the page's own doing and is left to it.
  announce() {
    const handle = this.part("snap-sheet-handle")
    if (!handle) return
    const label = handle.dataset[`label${this.snap[0].toUpperCase()}${this.snap.slice(1)}`]
    // Loaded as it is first needed: the live regions and what they import are heavier than this sheet.
    import("lostcoords/ui/helpers/announce").then(({ announce }) => announce(label))
  }

  // Tabbing into the body opens the sheet to its highest rest, so the focused element is on
  // screen. A Tab lands only where tabindex is 0 or more: focus anywhere else is a script's, such
  // as a new page's heading, which browsers mark :focus-visible even after a tap.
  reveal({ target }) {
    if (!isDrawnAsSheet(this.element)) return
    this.lift()
    if (!this.#inBody(target)) return
    const highest = this.names.at(-1)
    if (this.snap !== highest && target.tabIndex >= 0 && target.matches(":focus-visible"))
      this.settle(highest)
  }

  // Focus has left for somewhere else on the page: the keyboard, if it stays, is no longer the sheet's.
  left({ relatedTarget }) {
    if (!this.element.contains(relatedTarget)) this.lift({ keyboard: 0 })
  }

  // iOS and Android lay the on-screen keyboard over the page, so a sheet on the bottom edge would
  // sit under it, or with its top out of sight once the browser has panned the screen to show the
  // field. While the keyboard is up for a field in the sheet, the stylesheet stands the sheet on it
  // (--_lc-snap-sheet-keyboard, what the keyboard covers of it) and holds its highest rest to the
  // height left to see (--_lc-snap-sheet-viewport), and the field scrolls clear in the body. A keyboard for a field
  // elsewhere on the page leaves the sheet where it is.
  lift({ keyboard, covered, height } = keyboardInset()) {
    const style = this.element.style
    const field = this.element.querySelector(":focus")
    if (keyboard && field && isDrawnAsSheet(this.element)) {
      style.setProperty("--_lc-snap-sheet-keyboard", `${covered}px`)
      style.setProperty("--_lc-snap-sheet-viewport", `${height}px`)
      const body = this.part("snap-sheet-body")
      if (body?.contains(field)) scrollClear(body, field)
    } else {
      style.removeProperty("--_lc-snap-sheet-keyboard")
      style.removeProperty("--_lc-snap-sheet-viewport")
    }
  }

  asked({ detail }) {
    this.settle({ params: detail })
  }

  // Rests the sheet at a rest by name, settle("full"), or as an action at its snap param
  // (data-lc-snap-sheet-snap-param), which settleSheet() sends too. An action with a from param, a rest or several, moves the
  // sheet only from those, and no action moves it where it isn't drawn as a sheet.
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

  // Dropping the inline pose hands the sheet back to its CSS rest, which it transitions to.
  place(snap) {
    const style = this.element.style
    this.element.dataset.snap = snap
    this.part("snap-sheet-handle")?.setAttribute("aria-expanded", String(snap !== this.names[0]))
    style.transform = ""
    style.transition = ""
    this.dispatch("snap", { cancelable: false, detail: { snap } })
  }

  // A visit draws a new sheet with the same id in place of this one, at its own rest: it starts
  // where this one is and slides there (snap-sheet.css). At rest that is this rest by name, which
  // needs no layout: Turbo has just restyled the whole old page, and a measurement here would pay
  // for that on a page about to go. Only a sheet on the move measures. A morph keeps this sheet.
  handOn({ detail: { kind, incoming, renderMethod } }) {
    if (kind !== "render" || renderMethod === "morph") return
    if (!this.element.id || !isDrawnAsSheet(this.element)) return
    const next = incoming.querySelector(`#${CSS.escape(this.element.id)}`)
    if (!next?.classList.contains("lc-snap-sheet")) return
    const moving = this.slides > 0 || this.drag
    const from = moving ? `${this.visibleHeight()}px` : `var(--_lc-snap-sheet-${this.snap})`
    next.style.setProperty("--_lc-snap-sheet-from", from)
  }

  // Counts the sheet's own slides in flight. A slide cut short by the next one is cancelled, in
  // either order with the new one's start, so this counts rather than flips a flag. Once they have
  // played, a fling's beat and where this sheet started are spent.
  onSlide(event) {
    if (event.target !== this.element || event.propertyName !== "transform") return
    this.slides = Math.max(0, this.slides + (event.type === "transitionrun" ? 1 : -1))
    if (this.slides > 0) return
    this.element.style.removeProperty("--lc-duration-sheet")
    this.element.style.removeProperty("--_lc-snap-sheet-from")
  }

  // Below its highest rest the body can't scroll, so every vertical drag is the sheet's, and so
  // is any drag outside the body: the stylesheet gives those touch-action: none.
  owns(target) {
    return this.snap !== this.names.at(-1) || !this.#inBody(target)
  }

  // At the highest rest the body scrolls, and the sheet only takes a pull down once the body is
  // at its top.
  claims({ dy, target }) {
    return this.owns(target) || (dy > 0 && this.part("snap-sheet-body").scrollTop <= 0)
  }

  #inBody(target) {
    return this.part("snap-sheet-body")?.contains(target)
  }

  // A mouse press on the handle starts a drag at once, and may be a tap: the drag measures on its
  // first move.
  startDrag() {
    this.drag = { moved: false, from: this.snap }
  }

  // Reads every rest's height and where the sheet is in one layout, before the drag writes.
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
      room: STRETCH,
    })
    this.drag.shown = shown
    this.element.style.transform = `translateY(${height - shown}px)`
  }

  // A press on the handle that never moved is a tap, which cycle() answers.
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
    // A fling toward the rest keeps the finger's speed; a slow lift gets the full beat.
    const toward = Math.sign(visible - target.height) === Math.sign(velocity)
    pace(this.element, visible - target.height, toward ? velocity : 0)
    this.place(target.snap)
    this.announce()
  }

  // How far the sheet is slid down off the screen.
  slid() {
    const transform = getComputedStyle(this.element).transform
    return transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42
  }

  // The sheet's height less however far it is slid down off the screen.
  visibleHeight() {
    return this.element.offsetHeight - this.slid()
  }
}
