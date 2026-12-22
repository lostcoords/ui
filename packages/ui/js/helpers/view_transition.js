// View transitions across visits, Turbo's or htmx's (lc_view_transition_meta_tag). An element with
// data-lc-transition-name="<name>" moves into the element of the same name on the next page.
//
// A named element is drawn above the page, unclipped, while the transition runs, so one out of
// view would fly in from off screen, one cut off by a scrolling panel would fly over what is
// beside it, and two with one name cancel the transition. So a name is given only while the host
// captures a page, only to an element on screen and wholly inside each scroller that holds it, and
// only to the first of each name. An element with data-lc-transition-pressed-only is named on the
// page Turbo leaves only when the link pressed is it, holds it or sits inside it: one result of
// many grows into the page it opens while the others leave with their page. lc:visit comes
// before the host captures the page it leaves; lc:arrive "render" before it captures the page it renders,
// but before it scrolls that page too, so the new page is judged where Turbo is about to scroll
// it: its top, or the anchor the address names. Back and Forward restore a scroll position this
// can't know, and a refresh keeps it, so on those the new page is judged where it is. lc:arrive "load"
// comes once the transition has finished and takes the names away: a named element is a stacking
// context and a backdrop root, which would change how the page draws between visits. Every box is
// read before the first name is written, and nothing inside a named element out of view is read.
//
// An element with data-lc-transition-live and an id (a map that is data-turbo-permanent) stays live
// and clickable through a visit to a page that holds an element of that id: a transition draws the
// page from snapshots, which would freeze it. Between the two captures (lc:leave "render" runs
// inside the transition's update) <html> gets data-lc-transition-live, which the stylesheet
// answers by leaving the root out of the new state, so the live page shows under the named
// elements, and lc:arrive "load" takes it away.
//
// A transition snapshots both pages and holds the load until it ends. When the page left has
// nothing named, the visit swaps the page plainly: Turbo reads the leaving page's meta as it
// renders, so the kit's meta reads "none" from lc:visit until Turbo has decided, unless it asks
// for a crossfade on every visit (crossfade: true). Under reduced motion, the device's or the
// app's own (<html data-motion>), nothing is named and no transition runs.
//
// `import "lostcoords/ui"` loads this and calls delegateViewTransitions; calling it again does
// nothing.

const NAMED = "[data-lc-transition-name]"
const PRESSED_ONLY = "data-lc-transition-pressed-only"
const LIVE = "data-lc-transition-live"
const META = 'meta[name="view-transition"]'
const kitMeta = () => document.head.querySelector(`${META}[data-lc-view-transition]`)
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)")

let delegated = false
let named = []
let visit = null
let held = null

export function delegateViewTransitions() {
  if (delegated || !document.startViewTransition) return
  delegated = true

  // A visit starts before the page leaving is captured. The host swaps under a view transition
  // when the visit's detail.transition says so: Turbo reads the meta decide() sets, htmx the flag.
  document.addEventListener("lc:visit", ({ detail }) => {
    visit = { url: new URL(detail.url, location.href), action: detail.action }
    const source = detail.source
    const pressed = source?.closest?.(NAMED) ?? source?.querySelector?.(NAMED) ?? null
    detail.transition = decide(name(0, pressed))
  })
  document.addEventListener("lc:leave", ({ detail: { kind, incoming } }) => {
    if (kind !== "render") return
    // Turbo has merged the new head. Restore the old meta for Back, then carry the same
    // decision onto a preview: Turbo checks its meta again before rendering the response.
    const suppressed = held?.content === "none"
    if (suppressed) held.content = "same-origin"
    held =
      suppressed && document.documentElement.hasAttribute("data-turbo-preview") ? kitMeta() : null
    if (held) held.content = "none"
    document.documentElement.toggleAttribute(LIVE, Boolean(incoming && keepsLive(incoming)))
  })
  document.addEventListener("lc:arrive", ({ detail: { kind, renderMethod } }) => {
    if (kind === "render") {
      name(renderMethod === "morph" ? 0 : scrollAhead())
      visit = null
    } else if (kind === "load") {
      name(null)
      document.documentElement.removeAttribute(LIVE)
    }
  })
}

// Whether the page leaving has a live element that the page arriving holds too.
function keepsLive(newBody) {
  return [...document.querySelectorAll(`[${LIVE}][id]`)].some((element) =>
    newBody.querySelector(`#${CSS.escape(element.id)}`),
  )
}

// Names the elements on screen once the page has scrolled by `ahead`, and returns how many; null
// only takes names away. Leaving a page, `pressed` is the named element the reader pressed, which
// takes its name before any other.
function name(ahead, pressed = undefined) {
  const leaving = pressed !== undefined
  const elements = ahead === null || !transitions() ? [] : [...document.querySelectorAll(NAMED)]
  const candidates = elements
    .filter((element) => !leaving || !element.hasAttribute(PRESSED_ONLY) || element === pressed)
    .sort((a, b) => (b === pressed) - (a === pressed))
  const shown = placements(candidates, ahead)

  const chosen = new Map()
  candidates.forEach((element, index) => {
    const name = element.getAttribute("data-lc-transition-name")
    if (shown[index] === "in" && name && ![...chosen.values()].includes(name))
      chosen.set(element, name)
  })
  for (const element of named) if (!chosen.has(element)) element.style.viewTransitionName = ""
  for (const [element, name] of chosen) {
    if (element.style.viewTransitionName !== name) element.style.viewTransitionName = name
  }
  named = [...chosen.keys()]
  return named.length
}

// The kit's meta reads "none" for this visit when nothing is named and it asks for no crossfade,
// or under reduced motion; lc:leave "render" gives it back.
function decide(count) {
  const meta = kitMeta()
  if (!meta) return undefined
  const crossfade = meta.dataset.lcViewTransition === "crossfade"
  const content = !reducedMotion() && (count > 0 || crossfade) ? "same-origin" : "none"
  if (meta.content !== content) meta.content = content
  held = meta
  return content !== "none"
}

// How far the host will scroll the page it has just rendered: to its top, or to the anchor the
// address names; 0 for Back, Forward and a refresh, whose position this leaves as it is.
function scrollAhead() {
  if (!visit || visit.action === "restore") return 0
  const anchor = decodeURIComponent(visit.url.hash.slice(1))
  const target = anchor && document.getElementById(anchor)
  const top = target ? target.getBoundingClientRect().top + scrollY : 0
  const end = document.documentElement.scrollHeight - innerHeight
  return Math.max(0, Math.min(top, end)) - scrollY
}

// A meta that asks for transitions, the kit's whatever it reads during a visit, and motion allowed.
function transitions() {
  const meta = document.head.querySelector(META)
  const asks = meta?.content === "same-origin" || meta?.hasAttribute("data-lc-view-transition")
  return Boolean(asks) && !reducedMotion()
}

// Where each element sits once the page has scrolled by `ahead`: "in" view, "cut" by a scroller
// that holds it, or "out" of view. A scroller's box is read once for all it holds; an element
// inside a named element out of view is out, unread, since a box skipped for being off screen
// (content-visibility: auto) would be laid out to be read.
function placements(elements, ahead) {
  const clips = new Map()
  const out = new Set()
  return elements.map((element) => {
    const holder = element.parentElement?.closest(NAMED)
    const place = holder && out.has(holder) ? "out" : placement(element, clips, ahead)
    if (place === "out") out.add(element)
    return place
  })
}

// Any part of the box in the viewport, and all of it inside each scrolling or clipping ancestor
// below <body>, which scroll with the page: only the viewport is judged `ahead`. <html> and <body>
// clip to the viewport, which a tall element may run past.
function placement(element, clips, ahead) {
  const box = element.getBoundingClientRect()
  const top = box.top - ahead
  if (!box.width || !box.height) return "out"
  if (top + box.height <= 0 || top >= innerHeight || box.right <= 0 || box.left >= innerWidth)
    return "out"
  let place = "in"
  const body = document.body
  for (
    let parent = element.parentElement;
    parent && parent !== body;
    parent = parent.parentElement
  ) {
    if (!clips.has(parent)) clips.set(parent, clipOf(parent))
    const clip = clips.get(parent)
    if (!clip) continue
    if (box.bottom <= clip.top || box.top >= clip.bottom) return "out"
    if (box.right <= clip.left || box.left >= clip.right) return "out"
    if (
      box.top < clip.top ||
      box.bottom > clip.bottom ||
      box.left < clip.left ||
      box.right > clip.right
    )
      place = "cut"
  }
  return place
}

// As helpers/viewport's prefersReducedMotion, which reads the page's style as it loads: this module
// loads on every page with the meta.
function reducedMotion() {
  const motion = document.documentElement.dataset.motion
  return motion === "none" || motion === "reduced" || REDUCED.matches
}

function clipOf(element) {
  const { overflowX, overflowY } = getComputedStyle(element)
  return overflowX === "visible" && overflowY === "visible" ? null : element.getBoundingClientRect()
}
