// What the kit needs from whatever swaps the page, so no module outside an adapter says `turbo:`:
// `lc:leave` (a page or region is about to be replaced or cached) and `lc:arrive` (a page was
// restored or a region changed in place) on the document, `host.keep` and `host.visit`. Both events
// carry detail.target, the document or the frame or morphed element. A page may leave more than
// once on its way out, so what a listener does on leave must be safe to repeat. The default host
// needs no framework (pagehide, pageshow, location.assign); helpers/hosts/turbo.js is Turbo's.
const kept = new WeakMap()
let navigate = (url) => location.assign(url)

const signal = (type, detail) => document.dispatchEvent(new CustomEvent(type, { detail }))

export const host = {
  // For adapters. incoming is the page's new body when known; kind is "restore", "load", "morph" or "frame".
  leave: ({ target = document, ...rest } = {}) => signal("lc:leave", { target, ...rest }),
  arrive: ({ target = document, kind = "load", ...rest } = {}) =>
    signal("lc:arrive", { target, kind, ...rest }),
  use: ({ visit }) => {
    if (visit) navigate = visit
  },
  // Whether a morph must leave this attribute as the page has it.
  kept: (element, name) => Boolean(kept.get(element)?.get(name)),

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

  visit: (url, options) => navigate(url, options),
}

addEventListener("pagehide", () => host.leave())
addEventListener("pageshow", (event) => {
  if (event.persisted) host.arrive({ kind: "restore" })
})
