import { whenPresent } from "lostcoords/ui/helpers/arrival"
import { host } from "lostcoords/ui/helpers/host"
import { prefersReducedMotion } from "lostcoords/ui/helpers/viewport"

// A list whose rows come, change and go through page refreshes. The stylesheet plays each
// (list-motion.css, by data-lc-motion, data-lc-leaving and data-lc-rolling); this gives it what only
// the page in hand knows. Every list with data-lc-list-motion, and every figure with data-lc-roll,
// is served by listeners on the document, so a page of rows costs no controller each.
//
// - An added row (data-lc-motion="added", marked by the server) opens to its own height, measured
//   here with its animation off for a moment, so the open follows its curve all the way instead of
//   rushing through a guessed cap.
// - A morph drops a row that is gone from the new page in one frame, and the rows below it jump up.
//   This keeps such a row a moment longer, marked data-lc-leaving, and removes it when CSS has
//   closed it. The morph is the only place that knows the row's old position, which is why the
//   server doesn't mark it as it does an added row. Rows need ids, or the morph rewrites each into
//   the next and drops the last instead. The morph also moves the rows it keeps up past the one it
//   is told to keep, so where each row stood is noted as a render starts, and a leaving row goes
//   back after the row it followed before anything is drawn.
// - A figure marked data-lc-roll whose text a morph changes rolls from the old value to the new, up
//   when it grew and down when it shrank: in a row marked data-lc-motion="saved", or anywhere for
//   data-lc-roll="always" (a count). The old content is kept for the roll and dropped once played.
// - The host's cache never holds a mark, so a page restored later doesn't replay what played already.
//
// data-lc-list-motion is the list that opts in; its value is the selector of the rows that close
// (the list's own children without one). `import "lostcoords/ui"` loads this and calls
// delegateListMotion; calling it again does nothing.

const LIST = "[data-lc-list-motion]"

// Each row and the row before it, as the last render started, and the rows held after it.
let places = new Map()
const leaving = []
const rolls = []
let delegated = false

export function delegateListMotion() {
  if (delegated) return
  delegated = true
  host.watch((element) => element.hasAttribute("data-lc-roll") || isRow(element))
  document.addEventListener("lc:leave", (event) => {
    const { kind } = event.detail
    if (kind === "render" || kind === "frame") remember()
    else if (kind === "morph") morphing(event)
    else if (kind === "cache") clear()
  })
  document.addEventListener("lc:arrive", ({ detail }) => {
    if (detail.kind === "morph" || detail.kind === "frame") morphed()
  })
  whenPresent(
    '[data-lc-motion="added"], [data-lc-leaving="local"]',
    ["data-lc-motion", "data-lc-leaving"],
    measure,
  )
}

// A row of a list, as the morph reaches it.
function isRow(element) {
  const list = element.parentElement?.closest(LIST)
  if (!list) return false
  const selector = list.dataset.lcListMotion
  return selector ? element.matches(selector) : element.parentElement === list
}

function remember() {
  places = new Map()
  for (const list of document.querySelectorAll(LIST)) {
    for (const row of rows(list)) places.set(row, row.previousElementSibling)
  }
}

function rows(list) {
  const selector = list.dataset.lcListMotion
  return selector ? list.querySelectorAll(selector) : list.children
}

function morphing(event) {
  const { target: element, incoming: newElement } = event.detail
  if (newElement) return noteRoll(element, newElement)

  const list = element.parentElement?.closest(LIST)
  if (!list) return
  const selector = list.dataset.lcListMotion
  if (selector ? !element.matches(selector) : element.parentElement !== list) return
  if (element.hasAttribute("data-lc-leaving")) return event.preventDefault()

  measureClose(element)
  element.dataset.lcLeaving = ""
  // Nothing would ever end the wait for a row that doesn't animate: one that isn't drawn, or whose
  // reader prefers less motion.
  if (prefersReducedMotion() || element.getAnimations().length === 0) return

  event.preventDefault()
  const after = places.has(element) ? places.get(element) : element.previousElementSibling
  leaving.push({ element, parent: element.parentElement, after })
  element.inert = true
  // A row that comes back before it has gone (an Undo) is morphed back in place, which drops
  // data-lc-leaving and cancels the close; it stays.
  const leave = ({ target }) =>
    target === element && element.hasAttribute("data-lc-leaving") && element.remove()
  element.addEventListener("animationend", leave)
  element.addEventListener("animationcancel", leave)
}

// The morph is done: put the held rows back where they stood, and roll the figures it changed.
function morphed() {
  const order = [...places.keys()]
  const held = leaving.splice(0).sort((a, b) => order.indexOf(a.element) - order.indexOf(b.element))
  for (const { element, parent, after } of held) {
    if (!element.isConnected) continue
    if (after?.parentElement === parent) after.after(element)
    else if (!after) parent.prepend(element)
  }
  for (const roll of rolls.splice(0)) if (roll.element.isConnected) startRoll(roll)
}

function clear() {
  for (const row of document.querySelectorAll("[data-lc-leaving]")) row.remove()
  for (const figure of document.querySelectorAll("[data-lc-rolling]")) settle(figure)
  for (const row of document.querySelectorAll("[data-lc-motion]"))
    row.removeAttribute("data-lc-motion")
}

// A local draft can close a row without a host morph. Its owner marks it inert and
// removes it after the animation, or drops the marker to undo. Keep the same animation
// object so a caller already waiting for finished sees the actual close.
function measureClose(row) {
  row.style.setProperty("--_lc-motion-leaving-height", `${row.offsetHeight}px`)
}

// The open's target height, read with the animation off for a moment; putting it back starts it
// again from the top, all before the frame is drawn.
function measure(row) {
  if (!row.closest(LIST)) return
  if (row.dataset.lcLeaving === "local") return measureClose(row)
  if (row.style.getPropertyValue("--_lc-motion-height")) return
  row.style.animation = "none"
  row.style.setProperty("--_lc-motion-height", `${row.offsetHeight}px`)
  row.style.animation = ""
}

function noteRoll(element, newElement) {
  if (!element.hasAttribute("data-lc-roll") || prefersReducedMotion()) return
  if (element.dataset.lcRoll !== "always" && !newElement.closest('[data-lc-motion="saved"]')) return

  settle(element)
  const from = element.textContent.trim()
  const to = newElement.textContent.trim()
  if (from === to) return
  rolls.push({
    element,
    from: [...element.childNodes].map((node) => node.cloneNode(true)),
    up: figure(to) >= figure(from),
  })
}

// The old value and the new share one cell, the old leaving as the new arrives.
function startRoll({ element, from, up }) {
  const before = document.createElement("span")
  before.dataset.lcRollFrom = ""
  before.setAttribute("aria-hidden", "true")
  before.append(...from)
  const after = document.createElement("span")
  after.dataset.lcRollTo = ""
  after.append(...element.childNodes)

  element.dataset.lcRolling = up ? "up" : "down"
  element.append(before, after)
  // A morph can replace this roll before its cancellation arrives. Only settle our own.
  const done = ({ target }) =>
    target === after && after.parentElement === element && settle(element)
  after.addEventListener("animationend", done)
  after.addEventListener("animationcancel", done)
}

function settle(element) {
  const after = element.querySelector(":scope > [data-lc-roll-to]")
  if (!after) return
  element.replaceChildren(...after.childNodes)
  delete element.dataset.lcRolling
}

// "¥1,280", "≈ ¥24 ₩200", "3件": the first number in it, thousands commas dropped.
function figure(text) {
  return (
    Number.parseFloat(
      text
        .replace(/(\d),(?=\d{3}\b)/g, "$1")
        .replace(/[^\d.-]+/g, " ")
        .trim()
        .split(" ")[0],
    ) || 0
  )
}
