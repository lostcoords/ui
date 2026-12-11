import { Controller } from "@hotwired/stimulus"
import { nearest, pace, project, rubberBand, trackDrag } from "lostcoords/ui/helpers/drag"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"
import { afterExit, finished } from "lostcoords/ui/helpers/top_layer"
import { isSheetViewport, prefersReducedMotion } from "lostcoords/ui/helpers/viewport"

const MEDIUM_FRACTION = 0.5
const NO_DRAG = "input[type=range], [data-lc-sheet-no-drag]"
// A mouse drags the sheet by this much of its top edge.
const DRAG_ZONE = 28
// No keyboard reaches the top half of the screen.
const KEYBOARD_FREE = 0.5
// Fields a tap puts a caret in. A date or time field opens its picker on the tap's click.
const TEXT_FIELD =
  "textarea, input:is(:not([type]), [type=text], [type=search], [type=email], [type=url], [type=tel], [type=password], [type=number])"
const TIMING = "var(--lc-sheet-duration) var(--lc-ease-sheet)"
const SIDE = ".lc-sheet--start, .lc-sheet--end"

// A modal <dialog> that is a sheet on phones: it sits on the bottom edge at one of its detents,
// follows a drag between them, and a swipe down dismisses it. At every width it holds a close for
// its exit, so the dialog leaves the top layer only once it has slid or faded away. One rendered
// with open: opens as it arrives (see arrive). A side drawer (lc-sheet--start, lc-sheet--end) is
// never a bottom sheet: it has no detents and no drag.
export default class extends Controller {
  static values = {
    detents: { type: String, default: "fit" },
    open: Boolean,
    pageUrl: String,
    keepInFrame: Boolean,
  }
  static targets = ["grabber"]

  connect() {
    this.stopDrag = trackDrag(this.element, {
      enabled: (event) => this.isSheet && this.element.open && !event.target.closest(NO_DRAG),
      claims: (move) => this.claims(move),
      grip: (event) => event.clientY - this.element.getBoundingClientRect().top <= DRAG_ZONE,
      start: () => this.startDrag(),
      move: (dy) =>
        this.show(
          rubberBand(this.drag.visible - dy, {
            max: this.drag.largest,
            room: window.innerHeight - this.drag.largest + 24,
          }),
          this.drag.detents,
        ),
      end: (velocity) => this.release(velocity),
      tap: (event) => this.focusInPlace(event),
    })
    this.holdClose()
    this.repin = () => this.resized()
    this.shown = false
    this.observer = new MutationObserver(() => this.sync())
    this.observer.observe(this.element, { attributes: true, attributeFilter: ["open"] })
    this.sync()
    if (this.openValue) this.arrive()
  }

  // A dialog a Turbo frame's response or a stream delivers opens as it arrives, once: the value is
  // spent, so neither Turbo's snapshot for Back nor a morph against the server's HTML opens it
  // again. Only a sheet that arrives open needs the frame and dialog helpers
  // (helpers/modal_frame), so the rest don't download them. The feature list loads them too, as
  // such a sheet appears, alongside this controller and not after it.
  arrive() {
    const dialog = this.element
    dialog.removeAttribute("data-lc-sheet-open-value")
    keepThroughMorph(dialog, ["data-lc-sheet-open-value"])
    const options = { pageUrl: this.pageUrlValue, keep: this.keepInFrameValue }
    import("lostcoords/ui/helpers/modal_frame").then(({ arriveDialog }) =>
      arriveDialog(dialog, options),
    )
  }

  // The action of a close button inside the dialog. It asks as Escape does, so a close the dialog
  // was registered with (a form asking whether to discard its changes) decides, and closes
  // through the exit.
  close() {
    this.element.requestClose()
  }

  disconnect() {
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
    const detents = this.detents()
    this.rest(detents[0], detents)
  }

  // The inline height stays while the sheet slides away.
  closed() {
    window.removeEventListener("resize", this.repin)
    this.drag = null
    finished(this.element).then(() => {
      if (!this.element.open) this.resetSurface()
    })
  }

  // The keyboard rises over the sheet. Safari and in-app browsers shrink the page under it, which
  // would drag a bottom-pinned sheet up and squash it, so the sheet is placed from the top at the
  // height the screen had when it opened (see --_lc-sheet-floor in the CSS).
  pinFloor() {
    this.element.style.setProperty("--_lc-sheet-floor", `${window.innerHeight}px`)
  }

  // A rotation, split view or window resize: the sheet takes the screen's new height. Not while a
  // field in it has focus, when the resize is the keyboard's.
  resized() {
    if (!this.isSheet) return this.resetSurface()
    if (this.element.querySelector(":focus")?.matches(TEXT_FIELD)) return

    this.element.style.blockSize = ""
    this.pinFloor()
    const detents = this.detents()
    this.rest(detents.find((detent) => detent.large === this.detent?.large) ?? detents[0], detents)
  }

  // Sits the sheet at a detent, with no motion.
  rest(detent, detents) {
    this.detent = detent
    if (detents.length > 1 || detent.large) this.element.style.blockSize = `${detent.height}px`
    this.markGrabber(detents)
  }

  // The grabber says whether the sheet is at its large detent, and is no use to a sheet with one.
  markGrabber(detents) {
    if (!this.hasGrabberTarget) return

    const grabber = this.grabberTarget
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
    const detents = this.detents()
    if (detents.length < 2) return

    this.element.style.removeProperty("--lc-sheet-duration")
    this.settle(
      detents.find((detent) => detent.large !== this.detent?.large),
      detents,
    )
  }

  // A drag over a scroller is the sheet's when the scroller can't use it: a pull down with the
  // scroller at its top, or a push up while the sheet can still grow.
  claims({ dy, target }) {
    const scroller = this.scrollerFor(target)
    if (!scroller) return true
    if (dy > 0) return scroller.scrollTop <= 0
    return this.visibleHeight() < this.detents().at(-1).height - 1
  }

  startDrag() {
    const detents = this.detents()
    this.drag = { detents, largest: detents.at(-1).height, visible: this.visibleHeight() }
    this.settling = null
    this.element.style.transition = "none"
    this.element.style.willChange = "transform"

    const field = document.activeElement
    if (this.element.contains(field) && field.matches("input, textarea, select")) field.blur()
  }

  release(velocity) {
    const { detents } = this.drag
    const visible = this.visibleHeight()
    const projected = project(visible, velocity)
    if (velocity >= 0 && projected < detents[0].height * 0.6) return this.dismiss()

    const target = nearest(detents, projected)
    // A fling away from the target, or a lift in place, gets the full beat.
    const toward = Math.sign(visible - target.height) === Math.sign(velocity)
    pace(this.element, visible - target.height, toward ? velocity : 0)
    this.settle(target, detents)
  }

  // Eases the sheet to a detent, then hands it back to the stylesheet.
  settle(detent, detents = this.detents()) {
    this.detent = detent
    this.markGrabber(detents)
    const timing = prefersReducedMotion() ? "0s" : TIMING
    const style = this.element.style
    style.transition = `transform ${timing}, block-size ${timing}`
    this.show(detent.height, detents)
    const settling = (this.settling = finished(this.element).then(() => {
      if (this.settling !== settling) return
      style.transition = ""
      style.willChange = ""
      style.removeProperty("--lc-sheet-duration")
    }))
  }

  // A swipe down asks to close, as Escape does. The cancel may keep the dialog open (a listener
  // asking whether to discard changes): then the sheet settles back.
  dismiss() {
    this.element.requestClose()
    if (this.element.open && !this.exiting) this.settle(this.detent || this.detents()[0])
  }

  // The keyboard rises over the sheet; nothing moves to make room for it. But Safari scrolls the
  // page to "reveal" a tapped field even when the keyboard won't cover it, dragging the sheet up
  // and back. A text field in the top half, which no keyboard reaches, is focused while shifted
  // off-screen so there is nothing to reveal (react-aria's usePreventScroll trick), with the caret
  // where the tap was. Lower fields keep the native reveal: moving is better than typing blind.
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
      // An email or number field has no selection to set.
    }
    requestAnimationFrame(() => {
      field.style.transform = transform
    })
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
    this.submitted = (event) => {
      const method = event.submitter?.getAttribute("formmethod") || event.target.method
      if (method !== "dialog" || event.target.closest("dialog") !== dialog) return

      event.preventDefault()
      dialog.close(event.submitter?.value)
    }
    dialog.addEventListener("submit", this.submitted)
  }

  releaseClose() {
    delete this.element.close
    delete this.element.requestClose
    delete this.element.showModal
    this.element.removeEventListener("submit", this.submitted)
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
  // lc-sheet:beforeclose may keep it open, as a form with unsaved changes does while it asks.
  exit(value) {
    const dialog = this.element
    if (!dialog.open || this.exiting) return
    if (this.dispatch("beforeclose", { cancelable: true, detail: { value } }).defaultPrevented)
      return

    if (value !== undefined) dialog.returnValue = value
    this.dispatch("exit", { bubbles: false })
    this.settling = null
    dialog.style.transition = ""
    dialog.style.transform = ""
    afterExit(dialog, () => this.closeNow(value))
  }

  detents() {
    const names = this.detentsValue.split(/\s+/)
    // Read before fitHeight writes: a phone's innerHeight waits on a clean layout.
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

  // Between detents the sheet resizes, so a pinned footer stays on screen; below the smallest it
  // slides down whole; past the largest it stretches against resistance.
  show(visible, detents) {
    const smallest = detents[0].height
    const resizes = detents.length > 1 || detents[0].large
    const style = this.element.style

    if (visible < smallest) {
      style.transform = `translateY(${smallest - visible}px)`
      if (resizes) style.blockSize = `${smallest}px`
    } else {
      style.transform = ""
      if (resizes || visible > detents.at(-1).height) style.blockSize = `${visible}px`
    }
  }

  // The sheet's height less however far it is slid down off its resting place.
  visibleHeight() {
    const transform = getComputedStyle(this.element).transform
    const slid = transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42
    return this.element.getBoundingClientRect().height - slid
  }

  // Only a settle's inline transition animates block-size, so only that one is paused. Touching
  // the transition as the sheet opens would cancel its @starting-style slide-up and it would pop
  // into place.
  fitHeight() {
    const style = this.element.style
    const saved = [style.blockSize, style.transition]
    if (saved[1]) style.transition = "none"
    style.blockSize = "auto"
    const height = this.element.getBoundingClientRect().height
    ;[style.blockSize, style.transition] = saved
    return height
  }

  resetSurface() {
    const style = this.element.style
    this.settling = null
    style.transition = ""
    style.transform = ""
    style.willChange = ""
    style.blockSize = ""
    style.removeProperty("--_lc-sheet-floor")
    style.removeProperty("--lc-sheet-duration")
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
    return isSheetViewport() && !this.element.matches(SIDE)
  }
}
