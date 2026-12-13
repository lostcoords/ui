import { LcController } from "lostcoords/ui/helpers/controller"
import {
  landing,
  pace,
  project,
  rubberBand,
  trackDrag,
  unrubberBand,
} from "lostcoords/ui/helpers/drag"
import { keyboardInset, scrollClear, watchKeyboard } from "lostcoords/ui/helpers/keyboard"
import { afterExit, finished } from "lostcoords/ui/helpers/top_layer"
import { isSheetViewport, prefersReducedMotion } from "lostcoords/ui/helpers/viewport"

const MEDIUM_FRACTION = 0.5
const NO_DRAG = "input[type=range], [data-lc-sheet-no-drag]"
// A mouse drags the sheet by this much of its top edge.
const DRAG_ZONE = 28
// How far a drag can stretch the sheet past its largest detent, however far the finger goes: UIKit's
// sheet gives about this much. The surface goes on under its bottom edge (sheet.css), so the
// stretch shows more sheet and never the page.
const STRETCH = 56
const TIMING = "var(--lc-duration-sheet) var(--lc-ease-sheet)"
const DRAWER = ".lc-sheet--start, .lc-sheet--end"

// A modal <dialog> that is a sheet on phones: it sits on the bottom edge at one of its detents,
// follows a drag between them, and a swipe down dismisses it. The on-screen keyboard lifts it: its
// bottom edge sits on the keyboard, it is no taller than what the keyboard leaves, and the focused
// field scrolls clear of its bars (keyboardChanged). At every width it holds a close for
// its exit, so the dialog leaves the top layer only once it has slid or faded away. One rendered
// with open: opens as it arrives (see arrive). A drawer (edge:, lc-sheet--start, lc-sheet--end) is
// never a bottom sheet: it has no detents and no drag.
export default class extends LcController {
  static attrs = {
    detents: { type: String, default: "fit" },
    open: Boolean,
    pageUrl: String,
    keepInFrame: Boolean,
  }
  static on = {
    click: { "sheet-grabber": "toggleDetent" },
    focusin: { "": "reveal" },
    submit: { "": "submitted" },
  }

  setup() {
    this.stopDrag = trackDrag(this.element, {
      enabled: (event) => this.isSheet && this.element.open && !event.target.closest(NO_DRAG),
      owns: ({ target }) => this.owns(target),
      claims: (move) => this.claims(move),
      grip: (event) => event.clientY - this.element.getBoundingClientRect().top <= DRAG_ZONE,
      start: () => this.startDrag(),
      move: (dy) => this.follow(dy),
      end: (velocity) => this.release(velocity),
    })
    this.holdClose()
    this.shown = false
    this.observer = new MutationObserver(() => this.sync())
    this.observer.observe(this.element, { attributes: true, attributeFilter: ["open"] })
    this.sync()
    if (this.open) this.arrive()
  }

  // A dialog a Turbo frame's response or a stream delivers opens as it arrives, once: the value is
  // spent, so neither Turbo's snapshot for Back nor a morph against the server's HTML opens it
  // again. Only a sheet that arrives open needs the frame and dialog helpers
  // (helpers/modal_frame), so the rest don't download them. The feature list loads them too, as
  // such a sheet appears, alongside this controller and not after it.
  arrive() {
    const dialog = this.element
    dialog.removeAttribute("data-lc-sheet-open")
    this.keepAttributes(dialog, "data-lc-sheet-open")
    const options = { pageUrl: this.pageUrl, keep: this.keepInFrame }
    import("lostcoords/ui/helpers/modal_frame").then(async ({ arriveDialog, ready }) => {
      await ready
      arriveDialog(dialog, options)
    })
  }

  teardown() {
    this.observer.disconnect()
    this.stopDrag()
    this.releaseClose()
    this.stopKeyboard?.()
    this.resetSurface()
  }

  sync() {
    if (this.element.open === this.shown) return

    this.shown = this.element.open
    this.shown ? this.present() : this.closed()
  }

  present() {
    this.resetSurface()
    this.large = null
    this.stopKeyboard = watchKeyboard((inset) => this.keyboardChanged(inset))
    if (this.isSheet) this.keyboardChanged(keyboardInset())
  }

  // The inline height stays while the sheet slides away.
  closed() {
    this.stopKeyboard?.()
    this.drag = null
    this.keyboard = 0
    finished(this.element).then(() => {
      if (!this.element.open) this.resetSurface()
    })
  }

  // The room the sheet has changed: as it opens, when the keyboard rises or leaves, and on a
  // rotation, split view or window resize. iOS and Android lay the keyboard over the page, so a
  // sheet on the bottom edge would sit under it, or with its top out of sight once the browser
  // has panned the screen to show the field. The stylesheet lifts the sheet by what the keyboard
  // covers of it (--_lc-sheet-keyboard) and holds it to the height left to see
  // (--_lc-sheet-viewport), and the sheet takes its detent again in that room. Where the browser
  // resizes the page for the keyboard instead (interactive-widget=resizes-content, some webviews),
  // there is no keyboard to read and dvh has already said it.
  keyboardChanged({ keyboard, covered, height }) {
    const style = this.element.style
    this.keyboard = this.isSheet ? keyboard : 0
    if (this.keyboard) {
      style.setProperty("--_lc-sheet-keyboard", `${covered}px`)
      style.setProperty("--_lc-sheet-viewport", `${height}px`)
    } else {
      style.removeProperty("--_lc-sheet-keyboard")
      style.removeProperty("--_lc-sheet-viewport")
    }
    this.element.toggleAttribute("data-keyboard", this.keyboard > 0)
    if (!this.isSheet) return this.resetSurface()
    if (this.drag || this.exiting) return

    this.fit()
    this.reveal()
  }

  // Sits the sheet at the detent the visitor last chose, or its first, measured in the room it has now.
  fit() {
    this.element.style.blockSize = ""
    const detents = this.measureDetents()
    this.large ??= detents[0].large
    this.rest(detents.find((detent) => detent.large === this.large) ?? detents.at(-1), detents)
  }

  // Scrolls the focused field clear of the sheet's edges and of the bars that stick to them: as
  // the keyboard rises, and as its arrows or Tab move focus to a field the browser has scrolled
  // only as far as the sheet's edge, under a bar.
  reveal() {
    const field = this.isSheet && this.element.querySelector(":focus")
    if (!field || field.closest('[data-slot$="-header"], [data-slot$="-footer"]')) return
    const scroller = this.scrollerFor(field.parentElement)
    if (!scroller) return

    const bar = (name) => {
      const part =
        scroller === this.element && this.element.querySelector(`[data-slot$="-${name}"]`)
      return part && getComputedStyle(part).position === "sticky" ? part.offsetHeight : 0
    }
    scrollClear(scroller, field, { top: bar("header"), bottom: bar("footer") })
  }

  // Sits the sheet at a detent, with no motion: its own height, and no transform.
  rest(detent, detents) {
    this.detent = detent
    this.unlift()
    const resizes = detents.length > 1 || detent.large
    this.element.style.blockSize = resizes ? `${detent.height}px` : ""
    this.element.style.touchAction = this.scrollsAt(detent, detents) ? "" : "none"
    this.markGrabber(detents)
  }

  // The grabber says whether the sheet is at its large detent, and is no use to a sheet with one.
  markGrabber(detents) {
    const grabber = this.part("sheet-grabber")
    if (!grabber) return

    const large = Boolean(this.detent?.large)
    grabber.hidden = detents.length < 2
    grabber.setAttribute("aria-expanded", String(large))
    grabber.setAttribute(
      "aria-label",
      large ? grabber.dataset.collapseLabel : grabber.dataset.expandLabel,
    )
  }

  // Dragging is not the only way between two detents: the grabber is a button.
  toggleDetent() {
    const detents = this.measureDetents()
    if (detents.length < 2) return

    this.element.style.removeProperty("--lc-duration-sheet")
    this.lift(detents)
    this.choose(
      detents.find((detent) => detent.large !== this.detent?.large),
      detents,
    )
  }

  // Only the largest detent's content scrolls, and only if it is taller than the sheet. Everywhere
  // else the sheet owns the touch, and touch-action: none lets pointer events follow it from the
  // first pixel (see trackDrag's owns). A scroller inside the content keeps its own scrolling.
  scrollsAt(detent, detents) {
    const element = this.element
    return (
      detent.height === detents.at(-1).height && element.scrollHeight > element.clientHeight + 1
    )
  }

  owns(target) {
    if (this.element.style.touchAction !== "none") return false
    const scroller = this.scrollerFor(target)
    return !scroller || scroller === this.element
  }

  // A drag over a scroller is the sheet's when the scroller can't use it: a pull down with the
  // scroller at its top, or a push up while the sheet can still grow.
  claims({ dy, target }) {
    const scroller = this.scrollerFor(target)
    if (!scroller) return true
    if (dy > 0) return scroller.scrollTop <= 0
    return this.visibleHeight() < this.measureDetents().at(-1).height - 1
  }

  // A sheet moves by its transform alone, so a drag never makes the page lay out: it is laid out
  // once at its largest detent (lift) and slid down from there, and lays out at its own detent
  // again once it rests (unlift, rest). The start is read once, here.
  startDrag() {
    const detents = this.measureDetents()
    const largest = detents.at(-1).height
    const visible = this.visibleHeight()
    this.settling = null
    this.lift(detents, visible)
    this.element.style.willChange = "transform"
    this.drag = { detents, largest, shown: visible, room: STRETCH }
    // The finger moves a sheet already stretched past its top from where it is, not from where
    // the stretch's own resistance would put it.
    this.drag.start = unrubberBand(visible, { max: largest, room: STRETCH })
  }

  follow(dy) {
    const { start, largest, room } = this.drag
    this.drag.shown = rubberBand(start - dy, { max: largest, room })
    this.slide(this.drag.shown)
  }

  release(velocity) {
    const { detents, shown } = this.drag
    this.drag = null
    const projected = project(shown, velocity)
    if (velocity >= 0 && projected < detents[0].height * 0.6) return this.dismiss()

    const target = landing(detents, this.detent, shown, velocity)
    // A fling away from the target, or a lift in place, gets the full beat.
    const toward = Math.sign(shown - target.height) === Math.sign(velocity)
    pace(this.element, shown - target.height, toward ? velocity : 0)
    this.choose(target, detents)
  }

  // The detent a drag or the grabber picked is the one the sheet returns to when its room changes.
  choose(detent, detents) {
    this.large = detent.large
    this.settle(detent, detents)
  }

  // Lays the sheet out at its largest detent, slid down to where it shows now.
  lift(detents, visible = this.visibleHeight()) {
    const style = this.element.style
    this.span = detents.at(-1).height
    style.transition = "none"
    style.blockSize = `${this.span}px`
    style.transform = `translateY(${this.span - visible}px)`
  }

  // Puts `shown` pixels of the lifted sheet on screen. Past its top the sheet rises off the bottom
  // edge, by STRETCH at most, and shows the surface the stylesheet draws on under it.
  slide(shown) {
    this.element.style.transform = `translateY(${this.span - shown}px)`
  }

  // Eases the lifted sheet to a detent, then lays it out there and hands it back to the stylesheet.
  settle(detent, detents = this.measureDetents()) {
    this.detent = detent
    this.markGrabber(detents)
    const style = this.element.style
    style.transition = `transform ${prefersReducedMotion() ? "0s" : TIMING}`
    this.slide(detent.height)
    const settling = (this.settling = finished(this.element).then(() => {
      if (this.settling !== settling) return
      style.removeProperty("--lc-duration-sheet")
      this.rest(detent, detents)
    }))
  }

  // A swipe down asks to close, as Escape does. The cancel may keep the dialog open (a listener
  // asking whether to discard changes): then the sheet settles back.
  dismiss() {
    this.drag = null
    this.element.requestClose()
    if (this.element.open && !this.exiting) this.settle(this.detent || this.measureDetents()[0])
  }

  // Every way of closing goes through the exit: close(), requestClose(), Escape, the backdrop and
  // a method=dialog form, which the browser would close at once. showModal() as it plays calls the
  // exit off, where the browser would leave it to finish.
  holdClose() {
    const dialog = this.element
    const { close, showModal } = HTMLDialogElement.prototype
    this.closeNow = (value) => close.call(dialog, value)
    dialog.close = (value) => this.exit(value)
    dialog.showModal = () =>
      this.exiting ? dialog.removeAttribute("data-closing") : showModal.call(dialog)
    dialog.requestClose = (value) => {
      const cancel = new Event("cancel", { cancelable: true })
      dialog.dispatchEvent(cancel)
      if (!cancel.defaultPrevented) dialog.close(value)
    }
  }

  // A form method=dialog closes through the exit too, whichever it is in the dialog.
  submitted(event) {
    const dialog = this.element
    const method = event.submitter?.getAttribute("formmethod") || event.target.method
    if (method !== "dialog" || event.target.closest("dialog") !== dialog) return

    event.preventDefault()
    dialog.close(event.submitter?.value)
  }

  releaseClose() {
    delete this.element.close
    delete this.element.requestClose
    delete this.element.showModal
    if (this.exiting) {
      this.element.removeAttribute("data-closing")
      this.closeNow()
    }
  }

  // Held open for its exit (Safari, Firefox): it has closed as far as anything but the screen can
  // tell. Where the browser plays the exit itself, the dialog closes at once.
  get exiting() {
    return this.element.open && this.element.hasAttribute("data-closing")
  }

  // close fires once the exit ends; lc-sheet:exit tells a caller waiting on the answer now. First
  // lc-sheet:before-close may keep it open, as a form with unsaved changes does while it asks.
  exit(value) {
    const dialog = this.element
    if (!dialog.open || this.exiting) return
    if (this.dispatch("before-close", { cancelable: true, detail: { value } }).defaultPrevented)
      return

    if (value !== undefined) dialog.returnValue = value
    this.dispatch("exit", { cancelable: false, bubbles: false })
    this.settling = null
    this.drag = null
    dialog.style.transition = ""
    dialog.style.transform = ""
    afterExit(dialog, () => this.closeNow(value))
  }

  // The heights the sheet rests at, as its detents option names them.
  measureDetents() {
    const names = this.detents.split(/\s+/)
    // Read before fitHeight writes: a phone's innerHeight waits on a clean layout.
    const screen = window.innerHeight
    const large = Number.parseFloat(getComputedStyle(this.element).maxBlockSize) || screen
    const fit = Math.min(this.fitHeight(), large)
    const medium = Math.round(screen * MEDIUM_FRACTION)

    if (!names.includes("large")) return [{ height: fit, large: false }]
    // Over the keyboard a sheet that can be large is: half of what the keyboard leaves is no room to type in.
    if (!names.includes("medium") || this.keyboard) return [{ height: large, large: true }]
    if (fit <= medium) return [{ height: fit, large: false }]
    return [
      { height: medium, large: false },
      { height: large, large: true },
    ]
  }

  // The sheet's height less however far it is slid down off its resting place.
  visibleHeight() {
    const transform = getComputedStyle(this.element).transform
    const slid = transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42
    return this.element.offsetHeight - slid
  }

  // Touching the transition as the sheet opens would cancel its @starting-style slide-up and it
  // would pop into place, so only a sheet that has a transition inline pauses it.
  fitHeight() {
    const style = this.element.style
    const saved = [style.blockSize, style.transition]
    if (saved[1]) style.transition = "none"
    style.blockSize = "auto"
    const height = this.element.getBoundingClientRect().height
    ;[style.blockSize, style.transition] = saved
    return height
  }

  // Hands the sheet's placement back to the stylesheet.
  unlift() {
    const style = this.element.style
    this.settling = null
    style.transition = ""
    style.transform = ""
    style.willChange = ""
    style.removeProperty("--lc-duration-sheet")
  }

  resetSurface() {
    const style = this.element.style
    this.unlift()
    style.touchAction = ""
    style.blockSize = ""
    style.removeProperty("--_lc-sheet-keyboard")
    style.removeProperty("--_lc-sheet-viewport")
    this.element.removeAttribute("data-keyboard")
    style.removeProperty("--lc-duration-sheet")
  }

  scrollerFor(target) {
    for (let node = target; node; node = node.parentElement) {
      if (
        node.scrollHeight > node.clientHeight + 1 &&
        /auto|scroll/.test(getComputedStyle(node).overflowY)
      )
        return node
      if (node === this.element) return null
    }
    return null
  }

  get isSheet() {
    return isSheetViewport() && !this.element.matches(DRAWER)
  }
}
