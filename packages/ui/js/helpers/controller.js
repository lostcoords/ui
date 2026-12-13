import { Controller } from "@hotwired/stimulus"
import { composing } from "lostcoords/ui/helpers/composing"
import { host } from "lostcoords/ui/helpers/host"

// The base of the kit's controllers, and of an app's own that want the same convention:
//
//   static attrs   the options, read from plain attributes: `data-<identifier>-<name>` in kebab case,
//                  so `errorText` is `data-<identifier>-error-text`. A name is a type
//                  (String, Number, Boolean) or { type, default }. An absent Boolean is its default,
//                  false unless said; "false" is false and any other value true. An absent Number is
//                  0 and an absent String "" unless a default says otherwise.
//   static on      event -> slot -> method, called as method(event, part). The listener sits on the
//                  element and hears the part by its `data-slot`; the slot "" is the element itself.
//   setup()        after the listeners are bound (Stimulus's connect)
//   teardown()     after they are gone and the kept attributes are released (disconnect)
//   pageLeaving()  when the page is about to be replaced or cached (lc:leave on the document); a
//                  controller without it adds no document listener
//   listen(target, type, handler, options)  a listener that disconnect removes
//   part(slot), parts(slot)  the slot's elements that belong to this controller
//   keepAttributes(elements, names)  attributes a morph leaves as they are, released on disconnect
//
// Public actions stay methods, so `data-action="lc-snap-sheet#settle"` keeps working.

// Events that don't bubble reach the element only in the capture phase.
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

// These name a crossing of one element's edge: a capture listener hears them for every descendant
// entered too, so each matches only the element it was fired at, as an action on that element did.
const EDGE = new Set(["mouseenter", "mouseleave", "pointerenter", "pointerleave"])

const TYPES = new Set([String, Number, Boolean])

// A subclass adds to its parent's maps: `static on` in a subclass replaces the property, so the
// maps are merged up the chain, as Stimulus merges `values` and `targets`.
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
    if (taken?.get?.attr === spec) continue // a parent's registration defined it, the same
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

  // Stimulus calls afterLoad once per registration, for an app's subclass too, but after it has
  // connected the elements already on the page (a lazily loaded controller's own), so connect
  // prepares the class as well. A class is prepared once.
  static afterLoad(identifier) {
    // biome-ignore lint/complexity/noThisInStatic: this is the registered class, a subclass too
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

  // The nearest part the map names. A part inside a nested controller of the same kind is that
  // controller's, and an event inside one reaches only this element's own entry, which hears
  // everything that reaches it, as an action on it did.
  //
  // The walk follows the event's path as it was dispatched, not the tree as it is now, so a part a
  // listener below removed or replaced is still heard.
  handleEvent(event) {
    // A key an input method owns is no controller's.
    if (event.type === "keydown" && composing(event)) return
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

  // elements: an element, an array or a NodeList; attributeNames: a name or an array of names.
  keepAttributes(elements, attributeNames) {
    const names = [attributeNames].flat()
    const list = elements instanceof Element ? [elements] : [...(elements ?? [])]
    for (const element of list)
      if (element) this.abort.signal.addEventListener("abort", host.keep(element, names))
  }
}
