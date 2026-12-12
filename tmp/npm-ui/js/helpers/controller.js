import { Controller } from "@hotwired/stimulus"
import { host } from "./host.js"


const CAPTURE = new Set([
  "focus",
  "blur",
  "scroll",
  "scrollend",
  "toggle",
  "beforetoggle",
  "load",
  "error",
  "close",
  "cancel",
  "invalid",
  "abort",
  "loadstart",
  "loadeddata",
  "canplay",
  "play",
  "pause",
  "ended",
  "timeupdate",
  "progress",
  "volumechange",
  "mouseenter",
  "mouseleave",
  "pointerenter",
  "pointerleave",
])

const EDGE = new Set(["mouseenter", "mouseleave", "pointerenter", "pointerleave"])

const TYPES = new Set([String, Number, Boolean])

const merged = (klass, key, deep) => {
  if (klass === Controller) return {}
  const map = { ...merged(Object.getPrototypeOf(klass), key, deep) }
  for (const [name, own] of Object.entries(Object.hasOwn(klass, key) ? klass[key] : {}))
    map[name] = deep ? { ...map[name], ...own } : own
  return map
}

const member = (proto, name) =>
  proto &&
  (Object.getOwnPropertyDescriptor(proto, name) ?? member(Object.getPrototypeOf(proto), name))

const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

const prepare = (klass, identifier) => {
  if (Object.hasOwn(klass, "prepared")) return
  klass.events = merged(klass, "on", true)
  for (const [type, slots] of Object.entries(klass.events))
    for (const method of Object.values(slots))
      if (typeof klass.prototype[method] !== "function")
        throw new Error(`${identifier}: on.${type} names ${method}, which is no method`)

  for (const [name, spec] of Object.entries(merged(klass, "attrs"))) {
    const { type, default: fallback } = TYPES.has(spec) ? { type: spec } : spec
    if (!TYPES.has(type))
      throw new Error(`${identifier}: attr "${name}" is a String, Number or Boolean`)
    const taken = member(klass.prototype, name)
    if (taken?.get?.attr === spec) continue
    if (taken && !taken.get?.attr)
      throw new Error(`${identifier}: attr "${name}" is already a member`)
    const suffix = kebab(name)
    const get = function () {
      const value = this.element.getAttribute(`data-${this.identifier}-${suffix}`)
      if (type === Boolean) return value === null ? Boolean(fallback) : value !== "false"
      if (value === null) return fallback ?? (type === Number ? 0 : "")
      return type === Number ? Number(value) : value
    }
    get.attr = spec
    Object.defineProperty(klass.prototype, name, { get, configurable: true })
  }
  klass.prepared = true
}

export class LcController extends Controller {
  static attrs = {}
  static on = {}

  static afterLoad(identifier) {
    prepare(this, identifier)
  }

  connect() {
    prepare(this.constructor, this.identifier)
    this.abort = new AbortController()
    for (const type of Object.keys(this.constructor.events)) {
      this.element.addEventListener(type, this, {
        signal: this.abort.signal,
        capture: CAPTURE.has(type),
      })
    }
    if (this.pageLeaving) {
      this.listen(document, "lc:leave", ({ detail }) => {
        if (detail.target === document) this.pageLeaving()
      })
    }
    this.setup?.()
  }

  disconnect() {
    this.abort.abort()
    this.teardown?.()
  }

  handleEvent(event) {
    const slots = this.constructor.events[event.type]
    const path = event.composedPath()
    const end = path.indexOf(this.element)
    if (end < 0) return
    const below = path.slice(0, end).filter((node) => node instanceof Element)
    const nested = below.some((node) => node.matches(`[data-controller~="${this.identifier}"]`))
    const edge = EDGE.has(event.type)
    if (!nested) {
      for (const node of below) {
        const slot = node.dataset.slot
        if (slot && Object.hasOwn(slots, slot) && (!edge || node === event.target))
          return this[slots[slot]](event, node)
      }
    }
    if (Object.hasOwn(slots, "") && (!edge || event.target === this.element))
      return this[slots[""]](event, this.element)
  }

  listen(target, type, handler, options) {
    target.addEventListener(type, handler, { ...options, signal: this.abort.signal })
  }

  part(name) {
    return this.parts(name)[0] ?? null
  }

  parts(name) {
    return [...this.element.querySelectorAll(`[data-slot="${name}"]`)].filter(
      (part) => part.closest(`[data-controller~="${this.identifier}"]`) === this.element,
    )
  }

  keepAttributes(elements, attributeNames) {
    const names = [attributeNames].flat()
    const list = elements instanceof Element ? [elements] : [...(elements ?? [])]
    for (const element of list)
      if (element) this.abort.signal.addEventListener("abort", host.keep(element, names))
  }
}
