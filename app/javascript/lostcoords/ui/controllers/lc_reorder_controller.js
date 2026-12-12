import { Controller } from "@hotwired/stimulus"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"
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

const HANDLE = '[data-slot="reorder-handle"]'
const ITEM = '[data-slot="reorder-item"]'
const VALUE = '[data-slot="reorder-value"]'
// A press that moves less than this is not yet a drag.
const SLOP = 4

// lc_reorder: a list put in order by dragging a row's handle (mouse, touch or pen), or from the
// keyboard: Space picks the row up, the arrow keys, Home and End move it, Space drops it and
// Escape puts it back. The arrow keys move between handles while nothing is held, one Tab stop for
// all of them. A pointer drag reads every row's box once, as it begins, and then only writes
// transforms; near the edge of what scrolls, the list scrolls from a frame loop, never a scroll
// listener. The order is the rows' order in the document, so their hidden fields carry it.
//
// orientation: "horizontal" lays the items along a line that may wrap: the left and right arrows
// (flipped in right-to-left text) move them, and a drag follows the pointer both ways, the items it
// passes stepping into each other's places. A list can sit inside another's row: each controller
// answers only its own handles, and reads only its own items' fields.
export default class extends Controller {
  static targets = ["list", "item", "handle", "status"]
  static values = {
    orientation: { type: String, default: "vertical" },
    submit: Boolean,
    picked: String,
    moved: String,
    dropped: String,
    cancelled: String,
  }

  connect() {
    this.releases = this.handleTargets.map((handle) => keepThroughMorph(handle, ["tabindex"]))
    // An item gets data-fixed or loses it as the page's script decides: the Tab stop follows.
    this.watch = new MutationObserver(() => this.tabStop())
    this.watch.observe(this.element, {
      attributes: true,
      attributeFilter: ["data-fixed"],
      subtree: true,
    })
    this.tabStop()
  }

  disconnect() {
    this.watch.disconnect()
    this.stopDrag()
    for (const release of this.releases) release()
  }

  // The handles of items that may move; one of them is the list's Tab stop.
  get handles() {
    return this.handleTargets.filter((handle) => !handle.closest(ITEM)?.hasAttribute("data-fixed"))
  }

  tabStop() {
    const handles = this.handles
    if (handles.length && !handles.some((handle) => handle.getAttribute("tabindex") === "0"))
      rove(this.handleTargets, handles[0])
  }

  // ── Keyboard ─────────────────────────────────────────────────────────────

  key(event) {
    const handle = event.target.closest?.(HANDLE)
    if (!handle || event.target !== handle || this.drag || !this.handles.includes(handle)) return
    const held = this.held
    if (!held) {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault()
        this.pick(handle)
      } else {
        const next = navigate(event, this.handles, {
          orientation: this.across ? "horizontal" : "vertical",
          wrap: false,
        })
        if (next) rove(this.handleTargets, next)
      }
      return
    }

    const last = this.itemTargets.length - 1
    const index = this.itemTargets.indexOf(held.item)
    const to = { ...this.steps(index), Home: 0, End: last }[event.key]
    if (to !== undefined) {
      event.preventDefault()
      if (to < 0 || to > last || to === index) return
      this.place(held.item, index, to)
      this.announce(this.movedValue, held.item)
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault()
      this.drop()
    } else if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      this.cancel()
    }
  }

  // The keys that move a held item one place, and where to.
  steps(index) {
    if (!this.across) return { ArrowUp: index - 1, ArrowDown: index + 1 }
    const back = getComputedStyle(this.listTarget).direction === "rtl" ? 1 : -1
    return { ArrowLeft: index + back, ArrowRight: index - back }
  }

  get across() {
    return this.orientationValue === "horizontal"
  }

  // Focus leaving a held row drops it where it is.
  leave(event) {
    if (this.held && event.target === this.held.handle) this.drop()
  }

  pick(handle) {
    const item = handle.closest(ITEM)
    this.held = { item, handle, from: this.itemTargets.indexOf(item) }
    rove(this.handleTargets, handle)
    item.toggleAttribute("data-grabbed", true)
    this.element.toggleAttribute("data-holding", true)
    this.announce(this.pickedValue, item)
  }

  drop() {
    const { item, from } = this.held
    this.release()
    this.announce(this.droppedValue, item)
    this.settle(item, from)
  }

  cancel() {
    const { item, from } = this.held
    this.place(item, this.itemTargets.indexOf(item), from)
    this.release()
    this.announce(this.cancelledValue, item)
  }

  release() {
    this.held.item.removeAttribute("data-grabbed")
    this.element.removeAttribute("data-holding")
    this.held = null
  }

  // ── Pointer ──────────────────────────────────────────────────────────────

  grab(event) {
    const handle = event.target.closest?.(HANDLE)
    if (!handle || this.held || this.drag || !event.isPrimary || event.button !== 0) return
    if (!this.handles.includes(handle)) return
    // No text selection, and no focus ring on the handle from a press.
    event.preventDefault()
    try {
      handle.setPointerCapture(event.pointerId)
    } catch {
      // A pointer the browser no longer tracks has nothing to capture; the drag goes on without.
    }
    const item = handle.closest(ITEM)
    this.drag = {
      handle,
      item,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      started: false,
    }
    this.onMove = (moved) => this.follow(moved)
    this.onUp = (up) => this.finish(up)
    this.onCancel = () => this.abandon()
    this.onEscape = (pressed) => {
      if (pressed.key !== "Escape") return
      pressed.preventDefault()
      pressed.stopPropagation()
      this.abandon()
    }
    handle.addEventListener("pointermove", this.onMove)
    handle.addEventListener("pointerup", this.onUp)
    handle.addEventListener("pointercancel", this.onCancel)
    window.addEventListener("keydown", this.onEscape, true)
  }

  follow(event) {
    const drag = this.drag
    if (!drag || event.pointerId !== drag.pointerId) return
    if (!drag.started) {
      const moved = Math.max(
        Math.abs(event.clientY - drag.startY),
        this.across ? Math.abs(event.clientX - drag.startX) : 0,
      )
      if (moved < SLOP) return
      if (this.across) this.beginAcross()
      else this.begin()
    }
    drag.x = event.clientX
    drag.y = event.clientY
    this.render()
  }

  // Every read happens here, before the first write: the rows' boxes, and what scrolls the list.
  begin() {
    const drag = this.drag
    const items = this.itemTargets
    const boxes = items.map((item) => item.getBoundingClientRect())
    const list = this.listTarget.getBoundingClientRect()
    const scroller = scrollerOf(this.listTarget)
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
    const drag = this.drag
    const items = this.itemTargets
    const list = this.listTarget.getBoundingClientRect()
    const style = getComputedStyle(this.listTarget)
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
    const drag = this.drag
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
    const drag = this.drag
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
    const drag = this.drag
    if (drag.frame) return
    const frame = () => {
      drag.frame = null
      if (this.drag !== drag) return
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
    const drag = this.drag
    if (!drag || event.pointerId !== drag.pointerId) return
    if (!drag.started) return this.stopDrag()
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
    if (lift) {
      item.style.transform = lift
      requestAnimationFrame(() => {
        item.toggleAttribute("data-dropping", true)
        item.style.transform = ""
        item.addEventListener("transitionend", () => item.removeAttribute("data-dropping"), {
          once: true,
        })
      })
    }
    this.announce(this.droppedValue, item)
    this.settle(item, from)
  }

  abandon() {
    this.stopDrag()
  }

  // Ends a drag: no listeners, no frame, every row back at rest where the document has it.
  stopDrag() {
    const drag = this.drag
    if (!drag) return
    this.drag = null
    cancelAnimationFrame(drag.frame)
    drag.handle.removeEventListener("pointermove", this.onMove)
    drag.handle.removeEventListener("pointerup", this.onUp)
    drag.handle.removeEventListener("pointercancel", this.onCancel)
    window.removeEventListener("keydown", this.onEscape, true)
    if (!drag.started) return
    this.element.removeAttribute("data-dragging")
    drag.item.removeAttribute("data-grabbed")
    for (const item of drag.items) item.style.transform = ""
  }

  // ── The order ────────────────────────────────────────────────────────────

  // Puts the item at index from at index to by moving the items between around it.
  place(item, from, to, items = this.itemTargets) {
    const { after, before } = placeAround(items, from, to)
    if (after) item.after(...after)
    if (before) item.before(...before)
  }

  settle(item, from) {
    const to = this.itemTargets.indexOf(item)
    if (to === from) return
    const order = this.itemTargets.map((row) => fieldOf(row)?.value ?? null)
    this.dispatch("change", { detail: { item, from, to, order } })
    if (this.submitValue) this.form?.requestSubmit()
  }

  // The form the fields belong to: the list's own (url:), or the one around it.
  get form() {
    const field = this.itemTargets.length ? fieldOf(this.itemTargets[0]) : null
    return field?.form ?? this.element.closest("form")
  }

  announce(message, item) {
    const title =
      item.dataset.lcReorderTitle ??
      item.querySelector('[data-slot="list-item-title"]')?.textContent.trim() ??
      ""
    this.statusTarget.textContent = message
      .replace("%{item}", title)
      .replace("%{position}", this.itemTargets.indexOf(item) + 1)
      .replace("%{count}", this.itemTargets.length)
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
