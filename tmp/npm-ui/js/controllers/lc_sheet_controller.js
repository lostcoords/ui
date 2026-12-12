import { LcController } from "../helpers/controller.js"
import {
  landing,
  pace,
  project,
  rubberBand,
  trackDrag,
  unrubberBand,
} from "../helpers/drag.js"
import { afterExit, finished } from "../helpers/top_layer.js"
import { isSheetViewport, prefersReducedMotion } from "../helpers/viewport.js"

const MEDIUM_FRACTION = 0.5
const NO_DRAG = "input[type=range], [data-lc-sheet-no-drag]"
const DRAG_ZONE = 28
const KEYBOARD_FREE = 0.5
const TEXT_FIELD =
  "textarea, input:is(:not([type]), [type=text], [type=search], [type=email], [type=url], [type=tel], [type=password], [type=number])"
const TIMING = "var(--lc-duration-sheet) var(--lc-ease-sheet)"
const DRAWER = ".lc-sheet--start, .lc-sheet--end"

export default class extends LcController {
  static attrs = {
    detents: { type: String, default: "fit" },
    open: Boolean,
    pageUrl: String,
    keepInFrame: Boolean,
  }
  static on = {
    click: { "sheet-grabber": "toggleDetent" },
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
      tap: (event) => this.focusInPlace(event),
    })
    this.holdClose()
    this.repin = () => this.resized()
    this.shown = false
    this.observer = new MutationObserver(() => this.sync())
    this.observer.observe(this.element, { attributes: true, attributeFilter: ["open"] })
    this.sync()
    if (this.open) this.arrive()
  }

  arrive() {
    const dialog = this.element
    dialog.removeAttribute("data-lc-sheet-open")
    this.keepAttributes(dialog, "data-lc-sheet-open")
    const options = { pageUrl: this.pageUrl, keep: this.keepInFrame }
    import("../helpers/modal_frame.js").then(({ arriveDialog }) =>
      arriveDialog(dialog, options),
    )
  }

  teardown() {
    this.observer.disconnect()
    this.stopDrag()
    this.releaseClose()
    window.removeEventListener("resize", this.repin)
    this.resetSurface()
  }

  sync() {
    if (this.element.open === this.shown) return

    this.shown = this.element.open
    this.shown ? this.present() : this.closed()
  }

  present() {
    window.addEventListener("resize", this.repin)
    this.resetSurface()
    if (!this.isSheet) return

    this.pinFloor()
    const detents = this.measureDetents()
    this.rest(detents[0], detents)
  }

  closed() {
    window.removeEventListener("resize", this.repin)
    this.drag = null
    finished(this.element).then(() => {
      if (!this.element.open) this.resetSurface()
    })
  }

  pinFloor() {
    this.element.style.setProperty("--_lc-sheet-floor", `${window.innerHeight}px`)
  }

  resized() {
    if (!this.isSheet) return this.resetSurface()
    if (this.element.querySelector(":focus")?.matches(TEXT_FIELD)) return

    this.element.style.blockSize = ""
    this.pinFloor()
    const detents = this.measureDetents()
    this.rest(detents.find((detent) => detent.large === this.detent?.large) ?? detents[0], detents)
  }

  rest(detent, detents) {
    this.detent = detent
    this.unlift()
    const resizes = detents.length > 1 || detent.large
    this.element.style.blockSize = resizes ? `${detent.height}px` : ""
    this.element.style.touchAction = this.scrollsAt(detent, detents) ? "" : "none"
    this.markGrabber(detents)
  }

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

  toggleDetent() {
    const detents = this.measureDetents()
    if (detents.length < 2) return

    this.element.style.removeProperty("--lc-duration-sheet")
    this.lift(detents)
    this.settle(
      detents.find((detent) => detent.large !== this.detent?.large),
      detents,
    )
  }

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

  claims({ dy, target }) {
    const scroller = this.scrollerFor(target)
    if (!scroller) return true
    if (dy > 0) return scroller.scrollTop <= 0
    return this.visibleHeight() < this.measureDetents().at(-1).height - 1
  }

  startDrag() {
    const detents = this.measureDetents()
    const largest = detents.at(-1).height
    const visible = this.visibleHeight()
    this.settling = null
    this.lift(detents, visible)
    this.element.style.willChange = "transform"
    this.drag = { detents, largest, shown: visible, room: window.innerHeight - largest + 24 }
    this.drag.start = unrubberBand(visible, { max: largest, room: this.drag.room })

    const field = document.activeElement
    if (this.element.contains(field) && field.matches("input, textarea, select")) field.blur()
  }

  follow(dy) {
    const { start, largest, room } = this.drag
    this.drag.shown = rubberBand(start - dy, { max: largest, room })
    this.slide(this.drag.shown)
  }

  release(velocity) {
    const { detents, shown } = this.drag
    const projected = project(shown, velocity)
    if (velocity >= 0 && projected < detents[0].height * 0.6) return this.dismiss()

    const target = landing(detents, this.detent, shown, velocity)
    const toward = Math.sign(shown - target.height) === Math.sign(velocity)
    pace(this.element, shown - target.height, toward ? velocity : 0)
    this.settle(target, detents)
  }

  lift(detents, visible = this.visibleHeight()) {
    const style = this.element.style
    this.span = detents.at(-1).height
    style.transition = "none"
    style.blockSize = `${this.span}px`
    style.transform = `translateY(${this.span - visible}px)`
  }

  slide(shown) {
    const style = this.element.style
    style.transform = `translateY(${this.span - shown}px)`
    style.setProperty("--_lc-sheet-pull", `${Math.max(0, shown - this.span)}px`)
  }

  settle(detent, detents = this.measureDetents()) {
    this.detent = detent
    this.markGrabber(detents)
    const style = this.element.style
    style.transition = `transform ${prefersReducedMotion() ? "0s" : TIMING}`
    this.slide(detent.height)
    style.setProperty("--_lc-sheet-pull", "0px")
    const settling = (this.settling = finished(this.element).then(() => {
      if (this.settling !== settling) return
      style.removeProperty("--lc-duration-sheet")
      this.rest(detent, detents)
    }))
  }

  dismiss() {
    this.element.requestClose()
    if (this.element.open && !this.exiting) this.settle(this.detent || this.measureDetents()[0])
  }

  focusInPlace(event) {
    const field = event.target.closest?.(TEXT_FIELD)
    if (!event.cancelable || !field || field === document.activeElement) return
    if (field.getBoundingClientRect().bottom > window.innerHeight * KEYBOARD_FREE) return

    const { clientX, clientY } = event.changedTouches[0]
    const caret =
      document.caretPositionFromPoint?.(clientX, clientY)?.offset ??
      document.caretRangeFromPoint?.(clientX, clientY)?.startOffset
    event.preventDefault()
    const transform = field.style.transform
    field.style.transform = "translateY(-2000px)"
    field.focus()
    try {
      if (caret != null) field.setSelectionRange(caret, caret)
    } catch {
    }
    requestAnimationFrame(() => {
      field.style.transform = transform
    })
  }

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

  get exiting() {
    return this.element.open && this.element.hasAttribute("data-closing")
  }

  exit(value) {
    const dialog = this.element
    if (!dialog.open || this.exiting) return
    if (this.dispatch("before-close", { cancelable: true, detail: { value } }).defaultPrevented)
      return

    if (value !== undefined) dialog.returnValue = value
    this.dispatch("exit", { cancelable: false, bubbles: false })
    this.settling = null
    dialog.style.transition = ""
    dialog.style.transform = ""
    afterExit(dialog, () => this.closeNow(value))
  }

  measureDetents() {
    const names = this.detents.split(/\s+/)
    const screen = window.innerHeight
    const large = Number.parseFloat(getComputedStyle(this.element).maxBlockSize) || screen
    const fit = Math.min(this.fitHeight(), large)
    const medium = Math.round(screen * MEDIUM_FRACTION)

    if (!names.includes("large")) return [{ height: fit, large: false }]
    if (!names.includes("medium")) return [{ height: large, large: true }]
    if (fit <= medium) return [{ height: fit, large: false }]
    return [
      { height: medium, large: false },
      { height: large, large: true },
    ]
  }

  visibleHeight() {
    const transform = getComputedStyle(this.element).transform
    const slid = transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42
    return this.element.offsetHeight - slid
  }

  fitHeight() {
    const style = this.element.style
    const saved = [style.blockSize, style.transition]
    if (saved[1]) style.transition = "none"
    style.blockSize = "auto"
    const height = this.element.getBoundingClientRect().height
    ;[style.blockSize, style.transition] = saved
    return height
  }

  unlift() {
    const style = this.element.style
    this.settling = null
    style.transition = ""
    style.transform = ""
    style.willChange = ""
    style.removeProperty("--_lc-sheet-pull")
    style.removeProperty("--lc-duration-sheet")
  }

  resetSurface() {
    const style = this.element.style
    this.unlift()
    style.touchAction = ""
    style.blockSize = ""
    style.removeProperty("--_lc-sheet-floor")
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
