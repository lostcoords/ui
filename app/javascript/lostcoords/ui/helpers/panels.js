import { panelBehaviour } from "lostcoords/ui/helpers/floating_panel"
import {
  connectedPanel,
  menuBehaviour,
  popoverBehaviour,
} from "lostcoords/ui/helpers/panel_behaviours"

// --- One set of listeners for every host --------------------------------------------------------

// Every lc_menu, lc_popover, lc_split_button and dock menu on the page, now and later, through
// listeners on the document: the kit renders their host with data-lc-menu or data-lc-popover
// rather than a controller, so a page of sixty menus costs no controller each, and one is only
// state (in a WeakMap) once it has been used. A host of yours can carry the attribute too, around
// a panel rendered with trigger: false.
//
// Their markup is the controllers': trigger and popover targets, and data-action names the method
// a press runs (lc-menu#toggle, #close, #check, #choose, #toggleFromRow; lc-popover's the same),
// so an item or a label of yours with data-action="click->lc-popover#close" closes the popover
// around it. A host that carries data-controller="lc-menu" or "lc-popover" is the controller's,
// and left to it: that is how an app keeps a controller it calls, or subclasses.
// `import "lostcoords/ui"` loads this once their markup is on the page (helpers/features) and
// calls delegatePanels; calling it again does nothing.

const IDENTIFIERS = ["lc-menu", "lc-popover"]
const ACTIONS = ["toggle", "open", "close", "check", "choose", "toggleFromRow"]
// lc-menu#close, click->lc-popover#toggle:prevent: an action of the kit's panels, as Stimulus reads it.
const ACTION = /^(?:(\w[\w.:-]*)->)?(lc-menu|lc-popover)#(\w+)/
const hostSelector = (identifier) => `[data-${identifier}], [data-controller~="${identifier}"]`

// The kit's own host of identifier around element, or null where there is none or it carries the
// controller.
function hostAround(element, identifier) {
  const host = element?.closest?.(hostSelector(identifier))
  return host?.hasAttribute(`data-${identifier}`) && !isControllerHost(host, identifier)
    ? host
    : null
}

const isControllerHost = (host, identifier) =>
  (host.getAttribute("data-controller") ?? "").split(/\s+/).includes(identifier)

// A host run from the document, with what the behaviours need of a Stimulus controller.
class Host {
  constructor(element, identifier) {
    this.element = element
    this.identifier = identifier
  }

  // As Stimulus's Controller#dispatch.
  dispatch(
    name,
    {
      target = this.element,
      detail = {},
      prefix = this.identifier,
      bubbles = true,
      cancelable = true,
    } = {},
  ) {
    const event = new CustomEvent(`${prefix}:${name}`, { detail, bubbles, cancelable })
    target.dispatchEvent(event)
    return event
  }

  // As Stimulus finds targets: in the host, not in a host of the same kind inside it.
  targets(name) {
    const selector = `[data-${this.identifier}-target~="${name}"]`
    const inside = hostSelector(this.identifier)
    return [...this.element.querySelectorAll(selector)].filter(
      (element) => element.parentElement.closest(inside) === this.element,
    )
  }

  get triggerTargets() {
    return this.targets("trigger")
  }

  get triggerTarget() {
    return this.triggerTargets[0]
  }

  get hasTriggerTarget() {
    return Boolean(this.triggerTarget)
  }

  get popoverTarget() {
    return this.targets("popover")[0]
  }

  get hasPopoverTarget() {
    return Boolean(this.popoverTarget)
  }
}

class Menu extends menuBehaviour(panelBehaviour(Host)) {}
class Popover extends popoverBehaviour(panelBehaviour(Host)) {}

const KINDS = { "lc-menu": Menu, "lc-popover": Popover }
const panels = { "lc-menu": new WeakMap(), "lc-popover": new WeakMap() }
let delegated = false

function panelOn(host, identifier) {
  let panel = panels[identifier].get(host)
  if (!panel) panels[identifier].set(host, (panel = new KINDS[identifier](host, identifier)))
  return panel
}

// The menu or popover around element, with the lc-menu and lc-popover controllers' methods (open,
// close, toggle, isOpen): `panelFor(this.element)?.close()`. On a host with the controller it is
// the controller, once it has connected; on one with data-lc-menu or data-lc-popover, the panel
// this runs. So an app's code reads the same whether config.lostcoords_ui.delegated_panels is on
// or off. null where there is none.
export function panelFor(element) {
  const hosts = IDENTIFIERS.map((identifier) => [
    identifier,
    element?.closest?.(hostSelector(identifier)),
  ])
    .filter(([, host]) => host)
    .sort(([, a], [, b]) => (a.contains(b) ? 1 : -1))
  const [identifier, host] = hosts[0] ?? []
  if (!host) return null
  return isControllerHost(host, identifier)
    ? connectedPanel(host, identifier)
    : panelOn(host, identifier)
}

export function delegatePanels() {
  if (delegated) return
  delegated = true

  document.addEventListener("click", ignoreDisabled, { capture: true })
  document.addEventListener("click", clicked, { capture: true })
  document.addEventListener("keydown", keyPressed)
}

function ignoreDisabled(event) {
  const host = hostAround(event.target, "lc-menu")
  if (host) panelOn(host, "lc-menu").ignoreDisabled(event)
}

// Each menu around the key's target hears it, innermost first, as each host did.
function keyPressed(event) {
  let host = hostAround(event.target, "lc-menu")
  while (host) {
    panelOn(host, "lc-menu").handleKeydown(event)
    host = hostAround(host.parentElement, "lc-menu")
  }
}

// --- A press, where Stimulus would have run it ----------------------------------------------------

// A press runs each element's methods as it bubbles through that element, in its data-action's
// order, as Stimulus ran them: an item's lc-menu#close before the click->app#rename after it, and
// none once a listener below has stopped the press. A host opens its panel from a button of yours
// that names it before its own data-action runs. Seen from the document's capture, each element's
// methods are put just before its own listeners: on the element below it in the press's path,
// last, or for the element pressed, in its capture; methods after another click action of the
// element's, after its listeners.
let placed = []

function clicked(event) {
  for (const [node, listener, capture] of placed)
    node.removeEventListener("click", listener, capture)
  placed = []

  const path = event.composedPath().filter((node) => node instanceof Element)
  path.forEach((element, index) => {
    const { before, after } = stepsOn(element)
    if (before.length) {
      if (index === 0) place(element, true, event, before)
      else place(path[index - 1], false, event, before)
    }
    if (after.length) place(element, false, event, after)
  })
}

function place(node, capture, event, steps) {
  const listener = (heard) => {
    node.removeEventListener("click", listener, capture)
    if (heard !== event || (!capture && heard.cancelBubble)) return
    for (const step of steps) step(event)
  }
  node.addEventListener("click", listener, capture)
  placed.push([node, listener, capture])
}

// The methods a press on element runs, split where another click action of its comes first.
function stepsOn(element) {
  const before = []
  const after = []
  for (const identifier of IDENTIFIERS) {
    if (element.hasAttribute(`data-${identifier}`) && !isControllerHost(element, identifier))
      before.push((event) => panelOn(element, identifier).openFromControl(event))
  }
  const actions = element.getAttribute("data-action")
  if (!actions?.includes("lc-")) return { before, after }

  let steps = before
  for (const token of actions.trim().split(/\s+/)) {
    const [, type = defaultEvent(element), identifier, method] = token.match(ACTION) ?? []
    if (!identifier) {
      if ((token.includes("->") ? token.split("->")[0] : defaultEvent(element)) === "click")
        steps = after
      continue
    }
    if (type !== "click" || !ACTIONS.includes(method)) continue
    steps.push((event) => {
      const host = hostAround(element, identifier)
      if (!host) return
      panelOn(host, identifier)[method]({
        type: event.type,
        target: event.target,
        currentTarget: element,
        detail: event.detail,
        preventDefault: () => event.preventDefault(),
      })
    })
  }
  return { before, after }
}

// The event an action with none named listens for, as Stimulus has it: a press, except on a field.
function defaultEvent(element) {
  if (element instanceof HTMLInputElement) return element.type === "submit" ? "click" : "input"
  if (element instanceof HTMLTextAreaElement) return "input"
  if (element instanceof HTMLSelectElement) return "change"
  if (element instanceof HTMLFormElement) return "submit"
  return element instanceof HTMLDetailsElement ? "toggle" : "click"
}
