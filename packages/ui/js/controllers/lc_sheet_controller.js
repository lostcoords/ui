import { LcController } from "lostcoords/ui/helpers/controller"
import {
  glide,
  landing,
  pace,
  project,
  rubberBand,
  SMOOTH,
  scrollPast,
  sheetDuration,
  slideSheet,
  trackDrag,
  unrubberBand,
} from "lostcoords/ui/helpers/drag"
import {
  focusTappedField,
  layoutBottom,
  scrollClear,
  TYPED,
  visibleMiddle,
} from "lostcoords/ui/helpers/field_reveal"
import { fixedBox, keyboardInset, watchKeyboard } from "lostcoords/ui/helpers/keyboard"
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
// Animate between the two visible positions. Chasing the page's resize frames
// makes a sheet jump when the browser skips a frame or updates late.
const KEYBOARD_DURATION = 280

const DRAWER = ".lc-sheet--start, .lc-sheet--end"

// On phones a large sheet stays put above a scrolling form. A short sheet
// rides the keyboard. Drawers have no detents or drag.
export default class extends LcController {
  static attrs = {
    detents: { type: String, default: "fit" },
    open: Boolean,
    pageUrl: String,
    keepInFrame: Boolean,
  }
  static on = {
    click: { "sheet-grabber": "toggleDetent" },
    compositionstart: { "": "composition" },
    compositionend: { "": "composition" },
    focusin: { "": "focused" },
    focusout: { "": "handOn" },
    mousedown: { "": "pressed" },
    submit: { "": "submitted" },
  }

  setup() {
    this.stopDrag = trackDrag(this.element, {
      enabled: (event) =>
        this.isSheet && this.element.open && !this.exiting && !event.target.closest(NO_DRAG),
      // A full sheet stays put. Let the native click pick the field before
      // preventPan runs, or the click can land on the form behind it.
      tap: (event) => {
        if (this.composing) {
          this.composing.tap = event.target.closest("label")?.control ?? event.target
          this.composing.next = null
        } else if (!this.detent?.large) focusTappedField(event, (press) => this.pressed(press))
      },
      owns: ({ target }) => this.owns(target),
      claims: (move) => this.claims(move),
      scroller: (target) => this.scrollerFor(target),
      grip: (event) => event.clientY - this.element.getBoundingClientRect().top <= DRAG_ZONE,
      start: () => this.startDrag(),
      move: (dy) => this.follow(dy),
      end: (velocity) => this.release(velocity),
    })
    // exception: Safari can restore the page hundreds of milliseconds before
    // visualViewport changes. Only window scroll reports the new fixed origin.
    this.listen(window, "scroll", () => this.alignTop(), { passive: true })
    // exception: Chrome pans the visible viewport without scrolling the page.
    // Apply just the new origin during scroll. Waiting for the keyboard resize
    // callback leaves the header a frame behind throughout a field switch.
    const viewport = window.visualViewport
    if (viewport)
      this.listen(viewport, "scroll", () => {
        if (!this.keyboard || !this.detent?.large || this.drag || this.exiting) return
        this.pan = viewport.offsetTop
        this.setLength("--_lc-sheet-pan", this.pan)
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
    if (!this.isSheet) return
    this.keyboardChanged(keyboardInset())
  }

  // The inline height stays while the sheet slides away.
  closed() {
    this.stopKeyboard?.()
    this.cancelDrag()
    this.keyboard = 0
    finished(this.element).then(() => {
      if (!this.element.open) this.resetSurface()
    })
  }

  setLength(name, pixels) {
    this.element.style.setProperty(name, pixels == null ? "" : `${pixels}px`)
  }

  // Correct the pan in the same paint. Read the fixed origin, since scrollY
  // also includes any page scroll from before the dialog opened.
  alignTop() {
    if (!this.shown || !this.detent?.large || !(this.pan || window.visualViewport?.offsetTop))
      return
    this.setLength("--_lc-sheet-pan", -fixedBox().top)
  }

  // Brave reports the final visible height first, then resizes the layout over many
  // frames. Safari leaves the layout alone. Give the sheet a floor measured from the
  // top in both cases. Only a change to the visible area can move that floor.
  keyboardChanged({ keyboard, height }) {
    if (!this.isSheet) return this.resetSurface()
    if (this.drag || this.exiting) return
    const sheet = this.element
    const was = this.keyboard
    const pan = keyboard ? window.visualViewport.offsetTop : 0
    const width = window.innerWidth
    if (width !== this.width) {
      this.width = width
      this.releaseFloor()
      this.room = window.innerHeight
      this.clearKeyboard()
      this.fit()
    } else if (keyboard && was && this.visible === height && this.pan === pan) return
    else if (!keyboard && !was && !this.large) this.fit()
    const full = this.detent.large
    const previous = this.visible ?? this.room
    // Keep the short sheet on its own floor until the page finishes growing.
    // A browser can restore half the missing height in a single frame.
    const floor = keyboard ? height + pan : this.room
    this.keyboard = keyboard
    this.visible = height
    this.pan = pan
    this.covered = full && keyboard ? Math.max(0, this.room - height) : 0

    if (keyboard) {
      this.setLength("--_lc-sheet-room", full ? this.room : height)
      if (full) this.setLength("--_lc-sheet-pan", pan)
      this.setLength("--_lc-sheet-keyboard", this.covered)
      sheet.dataset.keyboard = full ? "cover" : "lift"
      if (full) sheet.style.touchAction = ""
    } else {
      const scroll = was && full ? this.body.scrollTop : 0
      this.clearKeyboard()
      if (was && full) this.keepScroll(scroll, Math.max(0, this.room - height))
      if (full || (!was && !this.ride)) this.room = height
    }
    if (!full && (keyboard || was)) this.moveFloor(previous, floor, !keyboard)
    if (keyboard) this.reveal()
  }

  // The page's bottom edge can lag innerHeight by two paints, then catch up in
  // a single jump. Animate once between the two visible edges, measured from
  // the top, regardless of how the browser resizes the page between them.
  moveFloor(previous, floor, returning) {
    const sheet = this.element
    const from = sheet.hasAttribute("data-sheet-lifted") ? layoutBottom(sheet) : previous
    this.ride?.cancel()
    sheet.setAttribute("data-sheet-lifted", "")
    this.setLength("--_lc-sheet-floor", floor)
    const ride = sheet.animate(
      { translate: [from, floor].map((y) => `0 calc(${y}px - 100%)`) },
      { duration: prefersReducedMotion() ? 0 : KEYBOARD_DURATION, easing: SMOOTH },
    )
    this.ride = ride
    ride.onfinish = () => {
      if (this.ride !== ride) return
      this.ride = null
      if (returning) {
        this.releaseFloor()
        this.room = window.innerHeight
      }
    }
  }

  releaseFloor() {
    this.ride?.cancel()
    this.ride = null
    this.element.removeAttribute("data-sheet-lifted")
    this.setLength("--_lc-sheet-floor")
  }

  clearKeyboard() {
    this.revealing = null
    delete this.element.dataset.keyboard
    for (const name of ["room", "pan", "keyboard", "editor"]) this.setLength(`--_lc-sheet-${name}`)
  }

  // The form scrolls independently of its header on a phone (sheet.css).
  // Other sheet layouts keep the dialog itself as their scroll container.
  get body() {
    return this.element.querySelector(':scope > [data-slot="sheet-header"] + form') ?? this.element
  }

  scrollRoom(pixels) {
    this.element.toggleAttribute("data-scroll-room", pixels > 0)
    this.setLength("--_lc-sheet-tail", pixels > 0 ? pixels : null)
  }

  // Keep just enough scroll range after dismissal. Measure with a full screen of
  // space so scrollHeight includes even a form shorter than the sheet. Brave may
  // still have most of its layout growth ahead of it at blur.
  keepScroll(scroll, growth) {
    const sheet = this.body
    if (!scroll) return this.scrollRoom(0)
    const height = sheet.clientHeight
    this.scrollRoom(height)
    const contentHeight = sheet.scrollHeight - height
    this.scrollRoom(scroll + growth + height - contentHeight)
    sheet.scrollTop = scroll
  }

  // Sits the sheet at the detent the visitor last chose, or its first, measured in the room it has now.
  fit() {
    this.element.style.blockSize = ""
    const detents = this.measureDetents()
    this.large ??= detents[0].large
    this.rest(detents.find((detent) => detent.large === this.large) ?? detents.at(-1), detents)
  }

  // A press focuses what is under it before its task ends: focus that moves otherwise is a
  // script's, Tab's or the keyboard's own arrows'. Where in a field it fell is the line a field
  // too tall to show whole keeps in sight (reveal).
  pressed({ target, clientY }) {
    this.pressedAt = target.matches(TYPED)
      ? { target, line: clientY - target.getBoundingClientRect().top }
      : null
    this.pressing = true
    setTimeout(() => {
      this.pressing = false
    })
  }

  // WebKit may focus the tapped field, return to the original field to
  // commit its text, then leave focus there. Only finish a switch the user
  // actually tapped and the browser accepted. Never interrupt conversion.
  composition({ type, target }) {
    if (type === "compositionstart") {
      this.composing = { field: target }
      return
    }
    const edit = this.composing
    if (!edit) return
    edit.committed = true
    // Let the native focus events finish and preventPan restore the fields
    // before measuring. A blur, another edit or a close cancels the switch.
    requestAnimationFrame(() => {
      if (this.composing !== edit) return
      const { field, next } = edit
      if (next && this.element.contains(next) && !this.exiting && field.matches(":focus"))
        next.focus({ preventScroll: true })
      this.composing = null
      if (this.shown && !this.exiting) this.reveal()
    })
  }

  // Centre the next field before Safari chooses which fields its arrows
  // can reach and pans the page. A tap keeps the field under the finger.
  handOn({ relatedTarget }) {
    this.revealing = null
    this.setLength("--_lc-sheet-editor")
    if (this.composing || !this.keyboard || this.pressing || !this.element.contains(relatedTarget))
      return
    if (!relatedTarget.matches(TYPED)) return
    this.reveal(relatedTarget, Math.floor(visibleMiddle()))
  }

  // Expand a half sheet once on focus. The keyboard can then cover its bottom
  // without moving the header or restarting the expansion.
  focused({ target }) {
    const typed = this.isSheet && target.matches?.(TYPED)
    const edit = this.composing
    const tapped = typed && this.detent?.large && (this.pressing || edit?.tap === target)
    // Chrome may commit on the old field immediately before focus moves.
    // Fit the new editor before the IME settles or Chrome will centre the
    // partly covered box, even with a visible caret. Leave the text alone.
    const editor = tapped && this.keyboard && target.localName === "textarea"
    if (editor) {
      const space = this.body.getBoundingClientRect().bottom - target.getBoundingClientRect().top
      this.setLength("--_lc-sheet-editor", space)
    }
    if (edit) {
      if (edit.committed || !typed) return
      if (target === edit.tap && target !== edit.field) edit.next = target
      if (!editor && this.detent?.large) this.preventPan(target)
      return
    }
    if (typed && !this.drag && !this.detent?.large) {
      const detents = this.measureDetents()
      const large = detents.find((detent) => detent.large)
      if (large && detents.length > 1) {
        this.expand(large, detents)
      }
    }
    this.reveal()
    if (tapped && !editor) this.preventPan(target)
  }

  // Safari can pan the entire page to a tapped field even with preventScroll.
  // Its compositor animates that pan after the DOM has reported the final
  // offset. Keep the field out of the pan target area until the next paint.
  // During conversion WebKit also scrolls the caret into view. An offscreen
  // caret would pull a scrolled form to the top, so give it the same visible
  // middle as an arrow switch, without moving the rest of the form.
  preventPan(field) {
    const { style } = field
    const previous = style.translate
    if (this.composing && this.keyboard) {
      const { top, bottom } = field.getBoundingClientRect()
      style.translate = `0 ${visibleMiddle() - (top + bottom) / 2}px`
    } else style.translate = "0 calc(-100lvh - 100%)"
    requestAnimationFrame(() => {
      style.translate = previous
    })
  }

  expand(large, detents) {
    const sheet = this.element
    const before = this.visibleHeight()
    this.large = true
    this.rest(large, detents)
    const distance = sheet.offsetHeight - before
    this.animateSlide(`translateY(${distance}px)`, "none")
  }

  // A single transform owns a change of detent or a keyboard-open exit. A new
  // gesture can interrupt it at the position visible on screen.
  animateSlide(from, to, timing = {}) {
    this.cancelSlide()
    this.motion = slideSheet(this.element, from, to, timing)
    return this.motion
  }

  // Reveal the field and label inside their own scrollport.
  reveal(field = this.element.querySelector(":focus"), middle = undefined) {
    if (!this.isSheet || !field) return
    if (field.closest('[data-slot$="-header"], [data-slot$="-footer"]')) return
    const scroller = this.scrollerFor(field.parentElement)
    if (!scroller) return

    // Extra scroll room only extends the sheet body. In a flex layout
    // a spacer outside the nested form would shrink it instead.
    if (middle !== undefined && this.detent.large && scroller === this.body)
      this.scrollRoom(Math.ceil(this.visible / 2))

    const bar = (name) => {
      const part = scroller.querySelector(`:scope > [data-slot$="-${name}"]`)
      return part && getComputedStyle(part).position === "sticky" ? part.offsetHeight : 0
    }
    const line = this.pressedAt?.target === field ? this.pressedAt.line : undefined
    // A nested scroller may already end above the keyboard. Clip at its actual edge.
    const under = this.element.dataset.keyboard === "cover" ? this.covered : 0
    scrollClear(scroller, field, {
      top: bar("header"),
      bottom: bar("footer"),
      // Allow a line for the keyboard's previous/next controls.
      limit: under ? this.element.getBoundingClientRect().bottom - under - 24 : undefined,
      move:
        under && middle === undefined && !prefersReducedMotion()
          ? (to) => this.scrollField(scroller, to)
          : null,
      middle,
      line,
    })
  }

  // Native smooth scroll can stop during a viewport pan. A critically
  // damped spring keeps its velocity when the keyboard changes height.
  scrollField(body, to) {
    if (this.revealing?.body === body) {
      this.revealing.to = to
      return
    }
    const motion = { body, to }
    this.revealing = motion
    let last = body.scrollTop
    let velocity = 0
    let time = performance.now()
    const tick = (now) => {
      if (motion !== this.revealing) return
      // Yield to an independent scroll, including a finger on the form.
      if (Math.abs(body.scrollTop - last) > 1) {
        this.revealing = null
        return
      }
      const dt = (Math.max(0, now - time) * 3) / KEYBOARD_DURATION
      time = now
      const decay = Math.exp(-dt)
      const distance = last - motion.to
      const step = (velocity + distance) * dt
      velocity = (velocity - step) * decay
      last = motion.to + (distance + step) * decay
      if (Math.abs(last - motion.to) < 0.5) {
        body.scrollTop = motion.to
        this.revealing = null
      } else {
        body.scrollTop = last
        requestAnimationFrame(tick)
      }
    }
    requestAnimationFrame(tick)
  }

  // Sits the sheet at a detent, with no motion: its own height, and no transform.
  rest(detent, detents) {
    this.detent = detent
    this.unlift()
    this.element.toggleAttribute("data-sheet-full", detent.large)
    const resizes = detents.length > 1 || detent.large
    // Large is all its max-block-size allows, in the stylesheet's own words: the sheet keeps to it
    // in the frame the page's height changes (a toolbar, a browser that resizes for the keyboard).
    this.element.style.blockSize = detent.large
      ? "var(--_lc-sheet-room, 100lvh)"
      : resizes
        ? `${detent.height}px`
        : ""
    this.markGrabber(detents)
    if (!detent.large) this.scrollRoom(0)
    this.element.style.touchAction = this.scrollsAt(detent, detents) ? "" : "none"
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
    this.settle(
      detents.find((detent) => detent.large !== this.detent?.large),
      detents,
    )
  }

  // Only the largest detent's content scrolls, and only if it is taller than the sheet. Everywhere
  // else the sheet owns the touch, and touch-action: none lets pointer events follow it from the
  // first pixel (see trackDrag's owns). A scroller inside the content keeps its own scrolling.
  scrollsAt(detent, detents) {
    const element = this.body
    return (
      detent.height === detents.at(-1).height && element.scrollHeight > element.clientHeight + 1
    )
  }

  owns(target) {
    if (this.element.style.touchAction !== "none") return false
    const scroller = this.scrollerFor(target)
    return !scroller || scroller === this.body
  }

  // A drag over a scroller is the sheet's when the scroller can't use it: a pull down with the
  // scroller at its top, from a touch's first move or once its scrolling has brought it there, or
  // a first push up while the sheet can still grow.
  claims({ dy, target, joining }) {
    const scroller = this.scrollerFor(target)
    if (!scroller) return true
    if (dy > 0) return scroller.scrollTop <= 0
    return !joining && this.visibleHeight() < this.measureDetents().at(-1).height - 1
  }

  // A sheet moves by its transform alone, so a drag never makes the page lay out: it is laid out
  // once at its largest detent (lift) and slid down from there, and lays out at its own detent
  // again once it rests (unlift, rest). The start is read once, here.
  startDrag() {
    const detents = this.measureDetents()
    const largest = detents.at(-1).height
    const visible = this.visibleHeight()
    this.lift(detents, visible)
    this.element.style.willChange = "transform"
    const body = this.body
    this.drag = {
      body,
      detents,
      largest,
      shown: visible,
      room: STRETCH,
      scrollTop: body.scrollTop,
    }
    // The finger moves a sheet already stretched past its top from where it is, not from where
    // the stretch's own resistance would put it.
    this.drag.start = unrubberBand(visible, { max: largest, room: STRETCH })
  }

  // Pushed up to its largest detent and on, the sheet scrolls its content with the finger, and
  // stretches only once that has no further to go. One that began there only stretches.
  follow(dy) {
    const { start, largest, room, scrollTop, body } = this.drag
    const over = start - dy - largest
    if (start < largest && (over > 0 || this.drag.scrolled))
      this.drag.scrolled = scrollPast(body, scrollTop, over)
    this.drag.shown = rubberBand(start - dy - (this.drag.scrolled ?? 0), { max: largest, room })
    this.slide(this.drag.shown)
  }

  release(velocity) {
    const { detents, shown, scrolled, body } = this.drag
    this.drag = null
    if (scrolled) glide(body, -velocity)
    const projected = project(shown, velocity)
    if (velocity >= 0 && projected < detents[0].height * 0.6) return this.dismiss()

    const target = landing(detents, this.detent, shown, velocity)
    // A fling away from the target, or a lift in place, gets the full beat.
    const toward = Math.sign(shown - target.height) === Math.sign(velocity)
    pace(this.element, shown - target.height, toward ? velocity : 0)
    // A fling keeps the curve used to calculate its duration in pace().
    const easing =
      toward && velocity
        ? getComputedStyle(this.element).getPropertyValue("--lc-ease-sheet").trim()
        : SMOOTH
    this.settle(target, detents, easing)
  }

  // Lays the sheet out at its largest detent, slid down to where it shows now.
  lift(detents, visible = this.visibleHeight()) {
    this.cancelSlide()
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

  // Keep the large layout while sliding. Remove the drag transform while CSS
  // transitions are still off. Otherwise restoring the half-height layout
  // applies the same offset a second time and slides the sheet in again.
  settle(detent, detents = this.measureDetents(), easing = SMOOTH) {
    this.large = detent.large
    this.detent = detent
    this.markGrabber(detents)
    const sheet = this.element
    const from = getComputedStyle(sheet).transform
    const to = `translateY(${this.span - detent.height}px)`
    sheet.style.transform = ""
    const motion = this.animateSlide(from, to, { fill: "forwards", easing })
    motion.onfinish = () => {
      if (this.motion === motion) this.rest(detent, detents)
    }
  }

  // Escape or a programmatic close can beat pointerup and its last queued move.
  cancelDrag() {
    this.stopDrag.cancel()
    this.drag = null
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
    dialog.showModal = () => {
      if (this.exiting) {
        this.cancelSlide()
        dialog.removeAttribute("data-closing")
      } else showModal.call(dialog)
    }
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
    this.cancelDrag()
    // WebKit can skip the transform transition when a submit blurs the input
    // and dismisses the keyboard in the same task. Start from the painted pose
    // before afterExit changes the dialog's state and waits for its animations.
    if (this.keyboard || this.motion?.playState === "running") {
      this.animateSlide(
        getComputedStyle(dialog).transform,
        "translateY(var(--_lc-sheet-offscreen))",
        {
          duration: sheetDuration(dialog, "--lc-duration-sheet-exit"),
          easing: getComputedStyle(dialog).getPropertyValue("--lc-ease-standard").trim(),
        },
      )
    }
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
    this.cancelSlide()
    style.transition = ""
    style.transform = ""
    style.willChange = ""
    style.removeProperty("--lc-duration-sheet")
  }

  cancelSlide() {
    this.motion?.cancel()
    this.motion = null
  }

  resetSurface() {
    const style = this.element.style
    this.unlift()
    style.touchAction = ""
    style.blockSize = ""
    this.element.removeAttribute("data-sheet-full")
    this.releaseFloor()
    this.composing = null
    this.visible = undefined
    this.width = undefined
    this.keyboard = 0
    this.clearKeyboard()
    this.scrollRoom(0)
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
