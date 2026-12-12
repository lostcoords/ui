
const NAMED = "[data-lc-transition-name]"
const PRESSED_ONLY = "data-lc-transition-pressed-only"
const LIVE = "data-lc-transition-live"
const META = 'meta[name="view-transition"]'
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)")

let delegated = false
let named = []
let visit = null
let pressed = null
let held = null

export function delegateViewTransitions() {
  if (delegated || !document.startViewTransition) return
  delegated = true

  addEventListener("turbo:click", ({ target }) => {
    pressed = target.closest(NAMED) ?? target.querySelector(NAMED)
  })
  addEventListener("turbo:visit", ({ detail: { url, action } }) => {
    visit = { url: new URL(url, location.href), action }
    decide(name(0, pressed))
    pressed = null
  })
  addEventListener("turbo:before-render", ({ detail: { newBody } }) => {
    if (held?.content === "none") held.content = "same-origin"
    held = null
    document.documentElement.toggleAttribute(LIVE, keepsLive(newBody))
  })
  addEventListener("turbo:render", ({ detail: { renderMethod } }) => {
    name(renderMethod === "morph" ? 0 : scrollAhead())
    visit = null
  })
  addEventListener("turbo:load", () => {
    name(null)
    document.documentElement.removeAttribute(LIVE)
  })
}

function keepsLive(newBody) {
  return [...document.querySelectorAll(`[${LIVE}][id]`)].some((element) =>
    newBody.querySelector(`#${CSS.escape(element.id)}`),
  )
}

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

function decide(count) {
  const meta = document.head.querySelector(`${META}[data-lc-view-transition]`)
  if (!meta) return
  const crossfade = meta.dataset.lcViewTransition === "crossfade"
  const content = !reducedMotion() && (count > 0 || crossfade) ? "same-origin" : "none"
  if (meta.content !== content) meta.content = content
  held = meta
}

function scrollAhead() {
  if (!visit || visit.action === "restore") return 0
  const anchor = decodeURIComponent(visit.url.hash.slice(1))
  const target = anchor && document.getElementById(anchor)
  const top = target ? target.getBoundingClientRect().top + scrollY : 0
  const end = document.documentElement.scrollHeight - innerHeight
  return Math.max(0, Math.min(top, end)) - scrollY
}

function transitions() {
  const meta = document.head.querySelector(META)
  const asks = meta?.content === "same-origin" || meta?.hasAttribute("data-lc-view-transition")
  return Boolean(asks) && !reducedMotion()
}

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

function reducedMotion() {
  const motion = document.documentElement.dataset.motion
  return motion === "none" || motion === "reduced" || REDUCED.matches
}

function clipOf(element) {
  const { overflowX, overflowY } = getComputedStyle(element)
  return overflowX === "visible" && overflowY === "visible" ? null : element.getBoundingClientRect()
}
