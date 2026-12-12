const kept = new WeakMap()
const halves = {}
const keepers = new Set()
const watchers = new Set()
let navigate = (url) => location.assign(url)

const signal = (type, detail, cancelable = false) =>
  document.dispatchEvent(new CustomEvent(type, { detail, cancelable }))

export const host = {
  leave: ({ target = document, kind = "unload", ...rest } = {}) =>
    signal("lc:leave", { target, kind, ...rest }, true),
  arrive: ({ target = document, kind = "load", ...rest } = {}) =>
    signal("lc:arrive", { target, kind, ...rest }),
  use({ visit, address, requestEvent, adapters }) {
    if (visit) navigate = visit
    if (address) host.address = address
    if (requestEvent) host.requestEvent = requestEvent
    Object.assign(halves, adapters)
  },
  requestEvent: null,
  action: null,
  address: (url) => history.replaceState(history.state, "", url),
  adapter: (module) => halves[module]?.(),
  visit: (url, options) => navigate(url, options),

  kept: (element, name) =>
    Boolean(kept.get(element)?.get(name)) || [...keepers].some((keeps) => keeps(element, name)),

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

  keepIf(keeps) {
    keepers.add(keeps)
    return () => keepers.delete(keeps)
  },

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
