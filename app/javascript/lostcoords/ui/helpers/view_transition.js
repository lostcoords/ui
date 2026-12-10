// View transitions across Turbo visits (lc_view_transition_meta_tag). An element with
// data-lc-transition-name="<name>" moves into the element of the same name on the next page.
//
// A named element is drawn above the page, unclipped, while the transition runs, so one out of
// view would fly in from off screen, and two with one name cancel the transition. So a name is
// given only while Turbo captures a page, only to an element on screen, and only to the first of
// each name. turbo:visit comes before Turbo captures the page it leaves; turbo:render before it
// captures the page it renders, but before it scrolls that page too, so the new page is judged
// where Turbo is about to scroll it: its top, or the anchor the address names. Back and Forward
// restore a scroll position this can't know, and a refresh keeps it, so on those the new page
// is judged where it is. turbo:load comes once the transition has finished and takes the names
// away: a named element is a stacking context and a backdrop root, which would change how the
// page draws between visits. Turbo starts no transition under reduced motion or without the meta
// on both pages, and then nothing is named. Every box is read before the first name is written.
//
// `import "lostcoords/ui"` loads this and calls delegateViewTransitions; calling it again does
// nothing.

const NAMED = "[data-lc-transition-name]"

let delegated = false
let named = []
let visit = null

export function delegateViewTransitions() {
  if (delegated || !document.startViewTransition) return
  delegated = true

  addEventListener("turbo:visit", ({ detail: { url, action } }) => {
    visit = { url: new URL(url, location.href), action }
    name(0)
  })
  addEventListener("turbo:render", ({ detail: { renderMethod } }) => {
    name(renderMethod === "morph" ? 0 : scrollAhead())
    visit = null
  })
  addEventListener("turbo:load", () => name(null))
}

// Names the elements on screen once the page has scrolled by `ahead`; null only takes names away.
function name(ahead) {
  const elements = ahead === null || !transitions() ? [] : [...document.querySelectorAll(NAMED)]
  const shown = elements.map((element) => onScreen(element.getBoundingClientRect(), ahead))

  const chosen = new Map()
  elements.forEach((element, index) => {
    const name = element.getAttribute("data-lc-transition-name")
    if (shown[index] && name && ![...chosen.values()].includes(name)) chosen.set(element, name)
  })
  for (const element of named) if (!chosen.has(element)) element.style.viewTransitionName = ""
  for (const [element, name] of chosen) {
    if (element.style.viewTransitionName !== name) element.style.viewTransitionName = name
  }
  named = [...chosen.keys()]
}

// How far Turbo will scroll the page it has just rendered: to its top, or to the anchor the
// address names; 0 for Back, Forward and a refresh, whose position this leaves as it is.
function scrollAhead() {
  if (!visit || visit.action === "restore") return 0
  const anchor = decodeURIComponent(visit.url.hash.slice(1))
  const target = anchor && document.getElementById(anchor)
  const top = target ? target.getBoundingClientRect().top + scrollY : 0
  const end = document.documentElement.scrollHeight - innerHeight
  return Math.max(0, Math.min(top, end)) - scrollY
}

// Turbo's own test: the meta on the page, and no request for reduced motion.
function transitions() {
  const meta = document.head.querySelector('meta[name="view-transition"]')
  return meta?.content === "same-origin" && !matchMedia("(prefers-reduced-motion: reduce)").matches
}

// Any part of the box in the viewport, at a size, once the page has scrolled by `ahead`.
function onScreen(box, ahead) {
  const top = box.top - ahead
  return (
    box.width > 0 &&
    box.height > 0 &&
    top + box.height > 0 &&
    top < innerHeight &&
    box.right > 0 &&
    box.left < innerWidth
  )
}
