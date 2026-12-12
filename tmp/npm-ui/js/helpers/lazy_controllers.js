import { whenPresent } from "./arrival.js"
import { holdUntil } from "./features.js"
import { preloadOnUse } from "./module_preload.js"
import { keepThroughMorph } from "./morph.js"
import { isShortcut, parseShortcut } from "./shortcut.js"

const LAZY = "[data-lc-lazy-controller]"
const STARTS = ["pointerdown", "focusin", "click", "change"]
const HOLD = ["click", "change", "keydown"]
const LIMIT = 10_000
const NATIVE = "label, input, select, textarea"

let delegated = false

export function delegateLazyControllers() {
  if (delegated) return
  delegated = true
  for (const type of STARTS) addEventListener(type, reached, { capture: true })
  addEventListener("keydown", pressed, { capture: true })
  whenPresent(LAZY, ["data-lc-lazy-controller"], announce)
}

function identifiers(element) {
  return (element.getAttribute("data-lc-lazy-controller") ?? "").split(/\s+/).filter(Boolean)
}

function attached(element) {
  return (element.getAttribute("data-controller") ?? "").split(/\s+/).filter(Boolean)
}

function waiting(element) {
  const controllers = attached(element)
  return identifiers(element).filter((identifier) => !controllers.includes(identifier))
}

function reached(event) {
  const element = event.target.closest?.(LAZY)
  if (!element || !waiting(element).length) return
  start([element], held(event) ? event : null)
}

function held(event) {
  if (event.type === "change") return true
  return event.type === "click" && !event.target.closest(NATIVE)
}

function pressed(event) {
  if (event.defaultPrevented || event.isComposing || event.repeat) return
  const elements = shortcutted(event).filter((element) => waiting(element).length)
  if (!elements.length || document.querySelector("dialog:modal:not([data-closing])")) return
  start(elements, event)
}

function shortcutted(event) {
  return [...document.querySelectorAll(LAZY)].filter(
    (element) =>
      !element.closest("[inert]") &&
      shortcuts(element).some(({ shortcut }) => isShortcut(event, shortcut)),
  )
}

function shortcuts(element) {
  return identifiers(element).flatMap((identifier) => {
    const text = element.getAttribute(`data-${identifier}-shortcut`)
    return text ? [{ identifier, shortcut: parseShortcut(text) }] : []
  })
}

function start(elements, event) {
  const connected = elements.flatMap((element) => {
    const identifiers = waiting(element)
    const done = identifiers.map(
      (identifier) =>
        new Promise((resolve) =>
          element.addEventListener(`${identifier}:connect`, resolve, { once: true }),
        ),
    )
    for (const identifier of identifiers) preloadOnUse(identifier)
    keepThroughMorph(element, ["data-controller"])
    element.setAttribute("data-controller", [...attached(element), ...identifiers].join(" "))
    return done
  })
  let timer
  const limit = new Promise((resolve) => {
    timer = setTimeout(resolve, LIMIT)
  })
  const done = Promise.race([Promise.all(connected), limit]).finally(() => clearTimeout(timer))
  holdUntil(done, { hold: HOLD, claims: (held) => claims(elements, held) }, event)
}

function claims(elements, event) {
  if (event.type === "keydown")
    return shortcutted(event).some((element) => elements.includes(element))
  return held(event) && elements.some((element) => element.contains(event.target))
}

function announce(element) {
  for (const { identifier, shortcut } of shortcuts(element)) {
    const part = (name) =>
      element.querySelector(`[data-slot="${identifier.replace(/^lc-/, "")}-${name}"]`)
    part("trigger")?.setAttribute("aria-keyshortcuts", shortcut.aria)
    const hint = part("shortcut")
    if (hint) hint.textContent = shortcut.hint
  }
}
