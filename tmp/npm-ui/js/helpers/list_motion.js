import { whenPresent } from "./arrival.js"
import { host } from "./host.js"
import { prefersReducedMotion } from "./viewport.js"


const LIST = "[data-lc-list-motion]"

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
  whenPresent('[data-lc-motion="added"]', ["data-lc-motion"], measure)
}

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

  element.style.setProperty("--_lc-motion-leaving-height", `${element.offsetHeight}px`)
  element.dataset.lcLeaving = ""
  if (prefersReducedMotion() || element.getAnimations().length === 0) return

  event.preventDefault()
  const after = places.has(element) ? places.get(element) : element.previousElementSibling
  leaving.push({ element, parent: element.parentElement, after })
  element.inert = true
  const leave = ({ target }) =>
    target === element && element.hasAttribute("data-lc-leaving") && element.remove()
  element.addEventListener("animationend", leave)
  element.addEventListener("animationcancel", leave)
}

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

function measure(row) {
  if (!row.closest(LIST) || row.style.getPropertyValue("--_lc-motion-height")) return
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
  const done = ({ target }) => target === after && settle(element)
  after.addEventListener("animationend", done)
  after.addEventListener("animationcancel", done)
}

function settle(element) {
  const after = element.querySelector(":scope > [data-lc-roll-to]")
  if (!after) return
  element.replaceChildren(...after.childNodes)
  delete element.dataset.lcRolling
}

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
