import { LcController } from "../helpers/controller.js"
import { swallowNextClick } from "../helpers/drag.js"
import {
  edgeSpeed,
  landingAcross,
  nearestIndex,
  placeAround,
  shiftAcross,
  shiftFor,
  slotIndex,
} from "../helpers/reorder.js"
import { navigate, rove } from "../helpers/roving_focus.js"

const HANDLE = '[data-slot="reorder-handle"]'
const ITEM = '[data-slot="reorder-item"]'
const VALUE = '[data-slot="reorder-value"]'
const SLOP = 4
const ROW_SLOP = 6
const HOLD = 400
const TOLERANCE = 8
const FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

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
    this.watch = new MutationObserver(() => this.tabStop())
    this.watch.observe(this.element, {
      attributes: true,
      attributeFilter: ["data-fixed"],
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

  get handles() {
    return this.handleParts.filter((handle) => !handle.closest(ITEM)?.hasAttribute("data-fixed"))
  }

  tabStop() {
    const handles = this.handles
    if (handles.length && !handles.some((handle) => handle.getAttribute("tabindex") === "0"))
      rove(this.handleParts, handles[0])
  }


  key(event) {
    const handle = event.target.closest?.(HANDLE)
    if (!handle || event.target !== handle || this.press || !this.handles.includes(handle)) return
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
        if (next) rove(this.handleParts, next)
      }
      return
    }

    const last = this.items.length - 1
    const index = this.items.indexOf(held.item)
    const to = { ...this.steps(index), Home: 0, End: last }[event.key]
    if (to !== undefined) {
      event.preventDefault()
      if (to < 0 || to > last || to === index) return
      this.place(held.item, index, to)
      this.announce(this.moved, held.item)
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault()
      this.drop()
    } else if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      this.cancel()
    }
  }

  steps(index) {
    if (!this.across) return { ArrowUp: index - 1, ArrowDown: index + 1 }
    const back = getComputedStyle(this.list).direction === "rtl" ? 1 : -1
    return { ArrowLeft: index + back, ArrowRight: index - back }
  }

  get across() {
    return this.orientation === "horizontal"
  }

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
    this.place(item, this.items.indexOf(item), from)
    this.release()
    this.announce(this.cancelled, item)
  }

  release() {
    this.held.item.removeAttribute("data-grabbed")
    this.element.removeAttribute("data-holding")
    this.held = null
  }


  grab(event) {
    if (this.held || this.press || !event.isPrimary || event.button !== 0 || event.defaultPrevented)
      return
    const handle = event.target.closest?.(HANDLE)
    if (handle) {
      if (!this.handles.includes(handle)) return
      event.preventDefault()
      this.arm(event, handle.closest(ITEM), handle)
    } else if (this.drag === "row") {
      const item = this.rowOf(event.target)
      if (!item || item.hasAttribute("data-fixed") || event.target.closest(FIELD)) return
      this.arm(event, item, null)
    }
  }

  rowOf(target) {
    const item = target.closest?.(ITEM)
    const owner = target.closest?.('[data-controller~="lc-reorder"]')
    return item && owner === this.element && this.items.includes(item) ? item : null
  }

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
      if (pressed.key !== "Escape") return
      pressed.preventDefault()
      pressed.stopPropagation()
      this.abandon()
    }
    this.onNative = (native) => native.preventDefault()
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
    }
  }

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
      if (drag.hold) return Math.max(dx, dy) > TOLERANCE ? this.stopDrag() : undefined
      if (Math.max(dy, this.across ? dx : 0) < drag.slop) return
      this.capture(drag.item, drag.pointerId)
      this.across ? this.beginAcross() : this.begin()
    }
    this.render()
  }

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
    if (drag.frame) {
      if (this.across) this.layoutAcross()
      else this.layout()
    }
    const { item, from, to, items } = drag
    const lift = this.across ? liftAcross(drag) : liftDown(drag)
    this.stopDrag()
    this.place(item, from, to, items)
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
    this.announce(this.dropped, item)
    this.settle(item, from)
  }

  abandon() {
    this.stopDrag()
  }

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

function fieldOf(item) {
  for (const field of item.querySelectorAll(VALUE)) if (field.closest(ITEM) === item) return field
  return null
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(value, max))
}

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
