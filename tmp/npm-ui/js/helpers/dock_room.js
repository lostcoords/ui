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

export function dockWidth(element) {
  return element.className.match(/\blc-(?:dock-|nav-list--dock)-until-(sm|md|lg)\b/)?.[1] ?? "all"
}
