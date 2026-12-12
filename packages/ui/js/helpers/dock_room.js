// While a dock shows, the page keeps room for it at the bottom of the screen (dock.css), and a docked
// nav list leaves room for an lc_dock's button. Both are set on the root, which can't ask what the
// page holds: a :root:has() is checked again across the whole page on almost any change to it. So
// each dock and docked nav list says it is on the page, and html[data-lc-dock] lists what they need:
//
//   all, sm, md, lg   a dock or docked nav list shows at every width, or below that breakpoint
//   button            an lc_dock is on the page, shown or not
//
// holdDockRoom(element, width, { button }) adds element's entry and returns the function that takes
// it away. A dock with the hidden attribute takes no room while it has it.
//
// The root's value sets an inherited variable, so each change to it restyles the whole page. A
// Turbo visit takes the old page's docks away and connects the new page's in one go: the entries
// are settled once that is over, and a page with the same docks leaves the root as it was.
const holds = new Map()
let syncing = false

function scheduleSync() {
  if (syncing) return
  syncing = true
  queueMicrotask(() => {
    syncing = false
    sync()
  })
}

function sync() {
  const tokens = new Set()
  for (const [element, { width, button }] of holds) {
    if (button) tokens.add("button")
    if (!element.hidden) tokens.add(width)
  }
  const value = [...tokens].sort().join(" ")
  const root = document.documentElement
  if (value) {
    if (root.getAttribute("data-lc-dock") !== value) root.setAttribute("data-lc-dock", value)
  } else root.removeAttribute("data-lc-dock")
}

export function holdDockRoom(element, width, { button = false } = {}) {
  const watch = new MutationObserver(sync)
  watch.observe(element, { attributes: true, attributeFilter: ["hidden"] })
  holds.set(element, { width, button })
  scheduleSync()

  return () => {
    watch.disconnect()
    holds.delete(element)
    scheduleSync()
  }
}

// The breakpoint below which an element with these classes shows: lc-dock--until-sm and
// lc-nav-list--dock-until-sm show below sm; lc-dock and lc-nav-list--dock show at every width.
export function dockWidth(element) {
  return element.className.match(/\blc-(?:dock-|nav-list--dock)-until-(sm|md|lg)\b/)?.[1] ?? "all"
}
