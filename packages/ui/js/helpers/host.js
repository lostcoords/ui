// What the kit needs from whatever swaps the page, so no module outside an adapter says `turbo:`:
// `lc:leave` and `lc:arrive` on the document (detail.target is the document, or the frame or morphed
// element), `host.keep`, `host.visit` and `host.morph`. A page may leave more than once on its way out, so what a
// listener does on leave must be safe to repeat. The default host needs no framework (pagehide,
// pageshow, location.assign); helpers/hosts/turbo.js is Turbo's.
//
// leave's detail.kind: "unload", "cache", "render" (detail.incoming is the new body, detail.renderMethod "replace" or "morph"), "frame" or
// "morph" (an element a module watches; cancelling the event holds it, and leave returns false).
// arrive's: "restore", "load", "render" (before the paint), "morph", "frame" (before the paint, as the new content is in) or "stream".
const kept = new WeakMap()
const halves = {}
const keepers = new Set()
const watchers = new Set()
let navigate = (url) => location.assign(url)
let morphWith

const signal = (type, detail, cancelable = false) =>
  document.dispatchEvent(new CustomEvent(type, { detail, cancelable }))

export const host = {
  // For adapters.
  leave: ({ target = document, kind = "unload", ...rest } = {}) =>
    signal("lc:leave", { target, kind, ...rest }, true),
  arrive: ({ target = document, kind = "load", ...rest } = {}) =>
    signal("lc:arrive", { target, kind, ...rest }),
  // lc:visit, as a visit starts (spec foundations.yml).
  visiting(detail) {
    signal("lc:visit", detail)
    return detail
  },
  // visit(url, options); address(url), which the host takes for the page it rendered; requestEvent,
  // the event a request announces itself with (a held one has detail.resume()); adapters, a function
  // per module that imports the host's half of it, loaded with the module.
  use({ visit, address, requestEvent, adapters, morph }) {
    if (visit) navigate = visit
    if (morph) morphWith = morph
    if (address) host.address = address
    if (requestEvent) host.requestEvent = requestEvent
    Object.assign(halves, adapters)
  },
  requestEvent: null,
  // How the page shown arrived, once the host says ("advance", "replace" or "restore").
  action: null,
  address: (url) => history.replaceState(history.state, "", url),
  adapter: (module) => halves[module]?.(),
  visit: (url, options) => navigate(url, options),
  // Morphs element into what counterpart (an element of another document) holds, keeping what host.keep names.
  morph: (element, counterpart) => morphWith(element, counterpart),

  // Whether a morph must leave this attribute as the page has it.
  kept: (element, name) =>
    Boolean(kept.get(element)?.get(name)) || [...keepers].some((keeps) => keeps(element, name)),

  // The attributes named stay as the page has them through a morph. Returns their release.
  keep(element, attributeNames) {
    const names = kept.get(element) ?? new Map()
    kept.set(element, names)
    for (const name of attributeNames) names.set(name, (names.get(name) ?? 0) + 1)
    let released = false
    return () => {
      if (released) return
      released = true
      for (const name of attributeNames) names.set(name, names.get(name) - 1)
    }
  },

  // keep for what only the moment decides (the focused field): attributes stay while
  // keeps(element, name) says so. Returns the release.
  keepIf(keeps) {
    keepers.add(keeps)
    return () => keepers.delete(keeps)
  },

  // The host sends a lc:leave of kind "morph" only for an element predicate(element) names, so a
  // page morph costs nothing for the rest. Returns the release.
  watch(predicate) {
    watchers.add(predicate)
    return () => watchers.delete(predicate)
  },
  watching: (element) => [...watchers].some((predicate) => predicate(element)),
}

addEventListener("pagehide", () => host.leave())
addEventListener("pageshow", (event) => {
  if (!event.persisted) return
  host.action = "restore"
  host.arrive({ kind: "restore" })
})
