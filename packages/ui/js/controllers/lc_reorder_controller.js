import { composing } from "lostcoords/ui/helpers/composing"
import { LcController } from "lostcoords/ui/helpers/controller"
import { swallowNextClick } from "lostcoords/ui/helpers/drag"
import {
  edgeSpeed,
  landingAcross,
  nearestIndex,
  placeAround,
  shiftAcross,
  shiftFor,
  slotIndex,
} from "lostcoords/ui/helpers/reorder"
import { navigate, rove } from "lostcoords/ui/helpers/roving_focus"
import { prefersReducedMotion } from "lostcoords/ui/helpers/viewport"

const HANDLE = '[data-slot="reorder-handle"]'
const ITEM = '[data-slot="reorder-item"]'
const VALUE = '[data-slot="reorder-value"]'
// A press that moves less than this is not yet a drag.
const SLOP = 4
// drag: "row" starts from anywhere in the row, so a link or a button in it must still be a click:
// the mouse drags after moving this far; a finger lifts the row after resting HOLD ms (the long
// press of iOS's and Android's lists) and a finger that moves more than TOLERANCE first is
// scrolling.
const ROW_SLOP = 6
const HOLD = 400
const TOLERANCE = 8
// A press on these is the field's own, to place a caret or select, not the row's.
const FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

// Space picks up or drops a row, arrows and Home/End move it, Escape restores it.
// DOM order determines form order. Nested lists handle only their own rows and fields.
//
// Pointer drags measure once, transform rows each frame and scroll near an edge.
// With drag: "row", a long press lifts the row so a tap can still follow a link
// and a swipe can scroll. Horizontal lists can wrap and reverse their arrows in RTL.
export default class extends LcController {
  static attrs = {
    orientation: { type: String, default: "vertical" },
    drag: { type: String, default: "handle" },
    submit: Boolean,
    picked: String,
    moved: String,
    dropped: String,
    cancelled: String,
  }
  static on = {
    pointerdown: { "reorder-list": "grab" },
    keydown: { "reorder-list": "key" },
    focusout: { "reorder-list": "leave" },
  }

  setup() {
    this.keepAttributes(this.handleParts, ["tabindex"])
    // A row can be removed, replaced, fixed or made movable while the list is live.
    this.watch = new MutationObserver(() => this.tabStop())
    this.watch.observe(this.element, {
      attributes: true,
      attributeFilter: ["data-fixed"],
      childList: true,
      subtree: true,
    })
    this.tabStop()
  }

  teardown() {
    this.watch.disconnect()
    this.stopDrag()
  }

  get list() {
    return this.part("reorder-list")
  }

  get items() {
    return this.parts("reorder-item")
  }

  get handleParts() {
    return this.parts("reorder-handle")
  }

  // The handles of items that may move; one of them is the list's Tab stop.
  get handles() {
    return this.handleParts.filter((handle) => !handle.closest(ITEM)?.hasAttribute("data-fixed"))
  }

  tabStop() {
    const handles = this.handles
    if (this.held && !handles.includes(this.held.handle)) this.release()
    const current =
      handles.find((handle) => handle.matches(":focus")) ??
      handles.find((handle) => handle.tabIndex === 0)
    rove(this.handleParts, current ?? handles[0])
  }

  // ── Keyboard ─────────────────────────────────────────────────────────────

  key(event) {
    const handle = event.target.closest?.(HANDLE)
    if (!handle || event.target !== handle || this.press || !this.handles.includes(handle)) return
    const held = this.held
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault()
      if (event.repeat) return
      if (held) this.drop()
      else this.pick(handle)
      return
    }
    if (!held) {
      const next = navigate(event, this.handles, {
        orientation: this.across ? "horizontal" : "vertical",
        wrap: false,
      })
      if (next) rove(this.handleParts, next)
      return
    }

    const last = this.items.length - 1
    const index = this.items.indexOf(held.item)
    const to = { ...this.steps(index), Home: 0, End: last }[event.key]
    if (to !== undefined) {
      event.preventDefault()
      if (to < 0 || to > last || to === index) return
      this.moveHeld(index, to)
      this.announce(this.moved, held.item)
    } else if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      this.cancel()
    }
  }

  moveHeld(from, to) {
    const { item, handle } = this.held
    this.place(item, from, to)
    // Let the browser lay out the new order before asking it to reveal a clipped handle.
    new IntersectionObserver(([entry], observer) => {
      observer.disconnect()
      if (entry.intersectionRatio < 1 && handle.matches(":focus"))
        handle.scrollIntoView({ block: "nearest", inline: "nearest" })
    }).observe(handle)
  }

  // The keys that move a held item one place, and where to.
  steps(index) {
    if (!this.across) return { ArrowUp: index - 1, ArrowDown: index + 1 }
    const back = getComputedStyle(this.list).direction === "rtl" ? 1 : -1
    return { ArrowLeft: index + back, ArrowRight: index - back }
  }

  get across() {
    return this.orientation === "horizontal"
  }

  // Focus leaving a held row drops it where it is.
  leave(event) {
    if (this.held && event.target === this.held.handle) this.drop()
  }

  pick(handle) {
    const item = handle.closest(ITEM)
    this.held = { item, handle, from: this.items.indexOf(item) }
    rove(this.handleParts, handle)
    item.toggleAttribute("data-grabbed", true)
    this.element.toggleAttribute("data-holding", true)
    this.announce(this.picked, item)
  }

  drop() {
    const { item, from } = this.held
    this.release()
    this.announce(this.dropped, item)
    this.settle(item, from)
  }

  cancel() {
    const { item, from } = this.held
    this.moveHeld(this.items.indexOf(item), from)
    this.release()
    this.announce(this.cancelled, item)
  }

  release() {
    this.held.item.removeAttribute("data-grabbed")
    this.element.removeAttribute("data-holding")
    this.held = null
  }

  // ── Pointer ──────────────────────────────────────────────────────────────

  grab(event) {
    if (this.held || this.press || !event.isPrimary || event.button !== 0 || event.defaultPrevented)
      return
    const handle = event.target.closest?.(HANDLE)
    if (handle) {
      if (!this.handles.includes(handle)) return
      // No text selection, and no focus ring on the handle from a press.
      event.preventDefault()
      this.arm(event, handle.closest(ITEM), handle)
    } else if (this.drag === "row") {
      const item = this.rowOf(event.target)
      if (!item || item.hasAttribute("data-fixed") || event.target.closest(FIELD)) return
      this.arm(event, item, null)
    }
  }

  // The row of this list a press landed in, not one of a list inside it.
  rowOf(target) {
    const item = target.closest?.(ITEM)
    const owner = target.closest?.('[data-controller~="lc-reorder"]')
    return item && owner === this.element && this.items.includes(item) ? item : null
  }

  // A press that may become a drag. handle: the handle pressed, which drags at once; none, a press
  // in the row, which waits to see whether it is a click, a scroll or a drag.
  arm(event, item, handle) {
    const touch = event.pointerType === "touch"
    if (handle) this.capture(handle, event.pointerId)
    this.press = {
      handle,
      item,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      slop: handle ? SLOP : ROW_SLOP,
      // A finger on the row waits for the long press; one on the handle drags as it moves.
      hold: !handle && touch,
      started: false,
    }
    const drag = this.press
    this.onMove = (moved) => this.follow(moved)
    this.onUp = (up) => this.finish(up)
    this.onCancel = (cancelled) => {
      if (cancelled.pointerId === drag.pointerId) this.abandon()
    }
    this.onEscape = (pressed) => {
      if (pressed.key !== "Escape" || composing(pressed)) return
      pressed.preventDefault()
      pressed.stopPropagation()
      this.abandon()
    }
    // The browser's own drag of a link, and a long press's menu, are not the row's.
    this.onNative = (native) => native.preventDefault()
    // Once lifted, a finger's move is the row's: scrolling can't be taken back after it starts, so
    // this is cancelled from the first move.
    this.onTouchMove = (moved) => drag.started && moved.cancelable && moved.preventDefault()
    window.addEventListener("pointermove", this.onMove)
    window.addEventListener("pointerup", this.onUp)
    window.addEventListener("pointercancel", this.onCancel)
    window.addEventListener("keydown", this.onEscape, true)
    if (!handle) {
      window.addEventListener("dragstart", this.onNative, true)
      window.addEventListener("contextmenu", this.onNative, true)
      window.addEventListener("touchmove", this.onTouchMove, { passive: false })
    }
    if (drag.hold) drag.timer = setTimeout(() => this.lift(), HOLD)
  }

  capture(element, pointerId) {
    try {
      element.setPointerCapture(pointerId)
    } catch {
      // A pointer the browser no longer tracks has nothing to capture; the drag goes on without.
    }
  }

  // The long press has held: the row comes up under the finger where it rests.
  lift() {
    const drag = this.press
    if (!drag || drag.started) return
    drag.timer = null
    drag.startX = drag.x
    drag.startY = drag.y
    this.across ? this.beginAcross() : this.begin()
    this.render()
    navigator.vibrate?.(10)
  }

  follow(event) {
    const drag = this.press
    if (!drag || event.pointerId !== drag.pointerId) return
    drag.x = event.clientX
    drag.y = event.clientY
    if (!drag.started) {
      const [dx, dy] = [
        Math.abs(event.clientX - drag.startX),
        Math.abs(event.clientY - drag.startY),
      ]
      // A finger that moves before the long press is scrolling the page.
      if (drag.hold) return Math.max(dx, dy) > TOLERANCE ? this.stopDrag() : undefined
      if (Math.max(dy, this.across ? dx : 0) < drag.slop) return
      this.capture(drag.item, drag.pointerId)
      this.across ? this.beginAcross() : this.begin()
    }
    this.render()
  }

  // Every read happens here, before the first write: the rows' boxes, and what scrolls the list.
  begin() {
    const drag = this.press
    const items = this.items
    const boxes = items.map((item) => item.getBoundingClientRect())
    const list = this.list.getBoundingClientRect()
    const scroller = scrollerOf(this.list)
    const page = scroller === document.scrollingElement
    const view = page ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect()
    Object.assign(drag, {
      started: true,
      items,
      from: items.indexOf(drag.item),
      to: items.indexOf(drag.item),
      tops: boxes.map((box) => box.top - list.top),
      heights: boxes.map((box) => box.height),
      height: list.height,
      listTop: list.top,
      scroller,
      view: { top: view.top, bottom: view.bottom },
      scrollTop: scroller.scrollTop,
      startScroll: scroller.scrollTop,
      maxScroll: scroller.scrollHeight - scroller.clientHeight,
      shifts: items.map(() => 0),
    })
    const { from, tops, heights } = drag
    drag.centres = tops.map((top, index) => top + heights[index] / 2)
    const gap = items.length > 1 ? Math.max(0, tops[1] - tops[0] - heights[0]) : 0
    drag.slot = heights[from] + gap
    drag.item.removeAttribute("data-dropping")
    this.element.toggleAttribute("data-dragging", true)
    drag.item.toggleAttribute("data-grabbed", true)
  }

  // Along a line: every box, the gap between items and the direction, read before any write. The
  // list doesn't scroll from here.
  beginAcross() {
    const drag = this.press
    const items = this.items
    const list = this.list.getBoundingClientRect()
    const style = getComputedStyle(this.list)
    const boxes = items.map((item) => {
      const box = item.getBoundingClientRect()
      return {
        left: box.left - list.left,
        top: box.top - list.top,
        width: box.width,
        height: box.height,
      }
    })
    const from = items.indexOf(drag.item)
    Object.assign(drag, {
      started: true,
      items,
      from,
      to: from,
      boxes,
      width: list.width,
      height: list.height,
      rtl: style.direction === "rtl",
      slot: boxes[from].width + (Number.parseFloat(style.columnGap) || 0),
      shifts: items.map(() => "none"),
    })
    drag.item.removeAttribute("data-dropping")
    this.element.toggleAttribute("data-dragging", true)
    drag.item.toggleAttribute("data-grabbed", true)
  }

  // Writes only: the held item follows the pointer within the list, both ways, and the items it
  // passes step into each other's places.
  layoutAcross() {
    const drag = this.press
    const { from, boxes } = drag
    const box = boxes[from]
    const x = clamp(drag.x - drag.startX, -box.left, drag.width - box.left - box.width)
    const y = clamp(drag.y - drag.startY, -box.top, drag.height - box.top - box.height)
    drag.travel = { x, y }
    drag.to = nearestIndex(boxes, box.left + box.width / 2 + x, box.top + box.height / 2 + y)
    drag.item.style.transform = `translate(${x}px, ${y}px)`
    drag.items.forEach((item, index) => {
      if (index === from) return
      const shift = shiftAcross(index, from, drag.to, boxes, drag.slot, drag.rtl)
      const transform = shift.x || shift.y ? `translate(${shift.x}px, ${shift.y}px)` : "none"
      if (transform === drag.shifts[index]) return
      drag.shifts[index] = transform
      item.style.transform = transform === "none" ? "" : transform
    })
  }

  // Writes only: the held row follows the pointer within the list, and the rows it passes step
  // aside.
  layout() {
    const drag = this.press
    const { from, tops, heights } = drag
    const scrolled = drag.scrollTop - drag.startScroll
    const offset = drag.y - drag.startY + scrolled
    const travel = Math.max(-tops[from], Math.min(offset, drag.height - tops[from] - heights[from]))
    drag.travel = travel
    drag.to = slotIndex(drag.centres, from, drag.centres[from] + travel)
    drag.item.style.transform = `translateY(${travel}px)`
    drag.items.forEach((item, index) => {
      if (index === from) return
      const shift = shiftFor(index, from, drag.to, drag.slot)
      if (shift === drag.shifts[index]) return
      drag.shifts[index] = shift
      item.style.transform = shift ? `translateY(${shift}px)` : ""
    })
  }

  // Every write of a drag happens in one frame: the scroll first, while the layout is still the one
  // the browser drew, then the rows' transforms. A pointer move only records where the pointer is, so
  // a scroll never follows a transform written in the same frame, which would make the browser lay
  // the list out again before it can scroll. Near the top or bottom of what scrolls the list, the
  // frame asks for the next one; it tracks the scroll position it set, so it never reads one back.
  // Browsers deliver pointer moves once a frame, before its animation frames, so the row still
  // follows the pointer in the same frame.
  render() {
    const drag = this.press
    if (drag.frame) return
    const frame = () => {
      drag.frame = null
      if (this.press !== drag) return
      if (this.across) return this.layoutAcross()
      const speed = edgeSpeed(drag.y, drag.view.top, drag.view.bottom)
      const next = Math.max(0, Math.min(drag.maxScroll, drag.scrollTop + speed))
      const scrolls = speed !== 0 && next !== drag.scrollTop
      if (scrolls) {
        drag.scrollTop = next
        drag.scroller.scrollTop = next
      }
      this.layout()
      if (scrolls) drag.frame = requestAnimationFrame(frame)
    }
    drag.frame = requestAnimationFrame(frame)
  }

  finish(event) {
    const drag = this.press
    if (!drag || event.pointerId !== drag.pointerId) return
    if (!drag.started) return this.stopDrag()
    if (!drag.handle) swallowNextClick()
    // A frame not yet run holds the pointer's last moves: the row lands where they put it. Writes
    // only, like the frame's.
    if (drag.frame) {
      if (this.across) this.layoutAcross()
      else this.layout()
    }
    const { item, from, to, items } = drag
    const lift = this.across ? liftAcross(drag) : liftDown(drag)
    this.stopDrag()
    this.place(item, from, to, items)
    // The row lands where the pointer left it, then slides into its place.
    if (lift && !prefersReducedMotion()) {
      item.style.transform = lift
      requestAnimationFrame(() => {
        if (!item.style.transform || item.hasAttribute("data-grabbed")) return
        item.toggleAttribute("data-dropping", true)
        item.style.transform = ""
        // A cancelled transition rejects finished, and a zero duration starts none.
        // A child's colour fade can end before either.
        const slide = item
          .getAnimations()
          .find((animation) => animation.transitionProperty === "transform")
        const clear = () => item.removeAttribute("data-dropping")
        if (slide) slide.finished.then(clear, clear)
        else clear()
      })
    }
    this.announce(this.dropped, item)
    this.settle(item, from)
  }

  abandon() {
    this.stopDrag()
  }

  // Ends a drag: no listeners, no frame, every row back at rest where the document has it.
  stopDrag() {
    const drag = this.press
    if (!drag) return
    this.press = null
    cancelAnimationFrame(drag.frame)
    clearTimeout(drag.timer)
    window.removeEventListener("pointermove", this.onMove)
    window.removeEventListener("pointerup", this.onUp)
    window.removeEventListener("pointercancel", this.onCancel)
    window.removeEventListener("keydown", this.onEscape, true)
    window.removeEventListener("dragstart", this.onNative, true)
    window.removeEventListener("contextmenu", this.onNative, true)
    window.removeEventListener("touchmove", this.onTouchMove)
    if (!drag.started) return
    this.element.removeAttribute("data-dragging")
    drag.item.removeAttribute("data-grabbed")
    for (const item of drag.items) item.style.transform = ""
  }

  // ── The order ────────────────────────────────────────────────────────────

  // Puts the item at index from at index to by moving the items between around it.
  place(item, from, to, items = this.items) {
    const { after, before } = placeAround(items, from, to)
    if (after) item.after(...after)
    if (before) item.before(...before)
  }

  settle(item, from) {
    const to = this.items.indexOf(item)
    if (to === from) return
    const order = this.items.map((row) => fieldOf(row)?.value ?? null)
    this.dispatch("change", { cancelable: false, detail: { item, from, to, order } })
    if (this.submit) this.form?.requestSubmit()
  }

  // The form the fields belong to: the list's own (url:), or the one around it.
  get form() {
    const field = this.items.length ? fieldOf(this.items[0]) : null
    return field?.form ?? this.element.closest("form")
  }

  announce(message, item) {
    const title =
      item.dataset.lcReorderTitle ??
      item.querySelector('[data-slot="list-item-title"]')?.textContent.trim() ??
      ""
    this.part("reorder-status").textContent = message
      .replace("%{item}", title)
      .replace("%{position}", this.items.indexOf(item) + 1)
      .replace("%{count}", this.items.length)
  }
}

// An item's own hidden field, not one of a list inside it.
function fieldOf(item) {
  for (const field of item.querySelectorAll(VALUE)) if (field.closest(ITEM) === item) return field
  return null
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(value, max))
}

// The transform that puts a dropped row back where the pointer left it, from the rest positions
// read as the drag began: a row lands at the top of its new place, or the bottom going down.
function liftDown({ from, to, tops, heights, travel }) {
  const landed = to > from ? tops[to] + heights[to] - heights[from] : tops[to]
  const lift = tops[from] + travel - landed
  return lift ? `translateY(${lift}px)` : ""
}

function liftAcross({ from, to, boxes, rtl, travel }) {
  const landed = landingAcross(from, to, boxes, rtl)
  const x = boxes[from].left + travel.x - landed.left
  const y = boxes[from].top + travel.y - landed.top
  return x || y ? `translate(${x}px, ${y}px)` : ""
}

// The nearest ancestor that scrolls vertically, or the page.
function scrollerOf(element) {
  for (
    let node = element.parentElement;
    node && node !== document.body;
    node = node.parentElement
  ) {
    const { overflowY } = getComputedStyle(node)
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight)
      return node
  }
  return document.scrollingElement
}
