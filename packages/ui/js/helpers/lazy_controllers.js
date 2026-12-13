import { whenPresent } from "lostcoords/ui/helpers/arrival"
import { composing } from "lostcoords/ui/helpers/composing"
import { holdUntil } from "lostcoords/ui/helpers/features"
import { host } from "lostcoords/ui/helpers/host"
import { preloadOnUse } from "lostcoords/ui/helpers/module_preload"
import { isShortcut, parseShortcut } from "lostcoords/ui/helpers/shortcut"

// A component that starts closed (lc_emoji_picker, and lc_search with lazy: true) renders
// data-lc-lazy-controller where it would render data-controller, so a page fetches its
// controller's code only once someone reaches for it. The first press, focus or change inside the element, or its shortcut, adds the
// identifier to data-controller, which the host's loader (lazyLoadControllersFrom) imports as it
// would a rendered one. The press or key that asked is held, with any other on the element, until
// the controller dispatches <identifier>:connect, and is then dispatched again (helpers/features),
// so it opens what it was meant to. A controller that hasn't connected in LIMIT lets them go.
//
// lc_controller_preload_tags lists each such controller's modules for the moment it starts
// (helpers/module_preload), so they arrive at once rather than one import after another.
//
// A shortcut is the controller's own shortcut option (data-<identifier>-shortcut, "mod+k" as
// lc_search takes it, helpers/shortcut): it works from the first load, and is announced at once on
// the element's trigger part (aria-keyshortcuts) and shortcut part (its keys, as the reader's
// platform names them), as the controller does once it connects. The parts are the slots
// "<name>-trigger" and "<name>-shortcut", the identifier without its lc- (search-trigger). `import "lostcoords/ui"` loads
// this when the page has such an element and calls delegateLazyControllers; calling it again does
// nothing.
const LAZY = "[data-lc-lazy-controller]"
const STARTS = ["pointerdown", "focusin", "click", "change"]
const HOLD = ["click", "change", "keydown"]
const LIMIT = 10_000
// A press on a label or a field keeps its own default (a radio checks) and its change is held
// instead: a click dispatched again doesn't check a radio in Firefox.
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

// A press or a change starts the element it lands in and waits for it; a pointerdown or a focus
// only starts it, so its code is on the way before the click.
function reached(event) {
  const element = event.target.closest?.(LAZY)
  if (!element || !waiting(element).length) return
  start([element], held(event) ? event : null)
}

function held(event) {
  if (event.type === "change") return true
  return event.type === "click" && !event.target.closest(NATIVE)
}

// The page-wide shortcut of an element that hasn't started: it starts the element, and the key is
// held until its controller can answer it. Another modal dialog on top keeps it from opening.
function pressed(event) {
  if (event.defaultPrevented || composing(event) || event.repeat) return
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

// Each identifier's shortcut on the element, parsed.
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
    // A morph to the server's HTML, which has no data-controller here, keeps it started.
    host.keep(element, ["data-controller"])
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

// The element's shortcut, on its trigger and hint, before the controller is there to say it.
function announce(element) {
  for (const { identifier, shortcut } of shortcuts(element)) {
    const part = (name) =>
      element.querySelector(`[data-slot="${identifier.replace(/^lc-/, "")}-${name}"]`)
    part("trigger")?.setAttribute("aria-keyshortcuts", shortcut.aria)
    const hint = part("shortcut")
    if (hint) hint.textContent = shortcut.hint
  }
}
