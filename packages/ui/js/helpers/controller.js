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
//   pageLeaving()  when the page is about to be replaced or cached (lc:leave on the document), not
//                  when it morphs into itself; a controller without it adds no document listener
//   listen(target, type, handler, options)  a listener that disconnect removes
//   part(slot), parts(slot)  the slot's elements that belong to this controller
//   keepAttributes(elements, names)  attributes a morph leaves as they are, released on disconnect
//
// Public actions stay methods, so `data-action="lc-snap-sheet#settle"` keeps working.

// Non-bubbling events need capture. Enter and leave also fire separately on descendants.
const EDGE = new Set(["mouseenter", "mouseleave", "pointerenter", "pointerleave"])
const CAPTURE = new Set([
  ...EDGE,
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
])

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

  // Lazy registration can connect before afterLoad. Either path prepares the class once.
  static afterLoad(identifier) {
    // biome-ignore lint/complexity/noThisInStatic: this is the registered class, a subclass too
    prepare(this, identifier)
  }

  connect() {
    prepare(this.constructor, this.identifier)
    this.abort = new AbortController()
    for (const type of Object.keys(this.constructor.events)) {
      this.listen(this.element, type, this, { capture: CAPTURE.has(type) })
    }
    if (this.pageLeaving) {
      this.listen(document, "lc:leave", ({ detail }) => {
        if (detail.target === document && detail.renderMethod !== "morph") this.pageLeaving()
      })
    }
    this.setup?.()
  }

  disconnect() {
    this.abort.abort()
    this.teardown?.()
  }

  // Follow the dispatched path even if a listener removed the target. A nested controller
  // owns its slots, but our root still hears the event.
  handleEvent(event) {
    const { type, target } = event
    if (type === "keydown" && composing(event)) return
    const slots = this.constructor.events[type]
    const edge = EDGE.has(type)
    let part
    for (const node of event.composedPath()) {
      if (node === this.element) break
      if (!(node instanceof Element)) continue
      if (node.matches(`[data-controller~="${this.identifier}"]`)) {
        part = null
        break
      }
      if (
        !part &&
        (!edge || node === target) &&
        node.dataset.slot &&
        Object.hasOwn(slots, node.dataset.slot)
      )
        part = node
    }
    if (part) return this[slots[part.dataset.slot]](event, part)
    if (Object.hasOwn(slots, "") && (!edge || target === this.element))
      return this[slots[""]](event, this.element)
  }

  listen(target, type, handler, options) {
    target.addEventListener(type, handler, { ...options, signal: this.abort.signal })
  }

  #owns(part) {
    return part.closest(`[data-controller~="${this.identifier}"]`) === this.element
  }

  part(name) {
    const first = this.element.querySelector(`[data-slot="${name}"]`)
    return first && !this.#owns(first) ? (this.parts(name)[0] ?? null) : first
  }

  parts(name) {
    return [...this.element.querySelectorAll(`[data-slot="${name}"]`)].filter(this.#owns, this)
  }

  // elements: an element, an array or a NodeList; attributeNames: a name or an array of names.
  keepAttributes(elements, attributeNames) {
    const names = [attributeNames].flat()
    const list = elements instanceof Element ? [elements] : [...(elements ?? [])]
    for (const element of list)
      if (element) this.abort.signal.addEventListener("abort", host.keep(element, names))
  }
}
