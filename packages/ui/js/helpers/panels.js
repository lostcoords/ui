import { panelBehaviour } from "lostcoords/ui/helpers/floating_panel"
import { menuItems, navigateMenu } from "lostcoords/ui/helpers/roving_focus"

// --- One set of listeners for every host --------------------------------------------------------

// Every lc_menu, lc_popover, lc_split_button and dock menu on the page, now and later, through
// listeners on the document: the kit renders their host with data-lc-menu or data-lc-popover, so
// a page of sixty menus costs no controller each, and one is only state (in a WeakMap) once it has
// been used. A host of yours carries the attribute too, around a panel rendered with
// trigger: false.
//
// The markup reads as Stimulus's: trigger and popover targets (data-lc-menu-target), and
// data-action names the method a press runs (lc-menu#toggle, #close, #check, #choose,
// #toggleFromRow; lc-popover's the same), so an item or a label of yours with
// data-action="click->lc-popover#close" closes the popover around it. No Stimulus controller runs
// them: panelFor(element) is the way to reach one from your code.
// `import "lostcoords/ui"` loads this once their markup is on the page (helpers/features) and
// calls delegatePanels; calling it again does nothing.

const IDENTIFIERS = ["lc-menu", "lc-popover"]
const ACTIONS = ["toggle", "open", "close", "check", "choose", "toggleFromRow"]
// lc-menu#close, click->lc-popover#toggle:prevent: an action of the kit's panels, as Stimulus reads it.
const ACTION = /^(?:(\w[\w.:-]*)->)?(lc-menu|lc-popover)#(\w+)/
const FOCUSABLE =
  'button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]'
const HOVER_DELAY = 150
const MENU_ITEM = '[role^="menuitem"]'

const hostAround = (element, identifier) => element?.closest?.(`[data-${identifier}]`) ?? null

// A host run from the document, with what a floating panel needs: its element, a dispatch and its
// trigger and popover targets.
class Host {
  constructor(element, identifier) {
    this.element = element
    this.identifier = identifier
  }

  // lc-menu:open, from the host: as Stimulus's Controller#dispatch.
  dispatch(
    name,
    {
      target = this.element,
      detail = {},
      prefix = this.identifier,
      bubbles = true,
      cancelable = false,
    } = {},
  ) {
    const event = new CustomEvent(`${prefix}:${name}`, { detail, bubbles, cancelable })
    target.dispatchEvent(event)
    return event
  }

  // In the host, not in a host of the same kind inside it.
  targets(name) {
    const selector = `[data-${this.identifier}-target~="${name}"]`
    return [...this.element.querySelectorAll(selector)].filter(
      (element) => hostAround(element.parentElement, this.identifier) === this.element,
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

// The ARIA menu button. The menu is one Tab stop: arrows move between its items, and Tab closes
// it and moves on from the trigger. Keys are heard on the document, so a trigger or panel that a
// morph replaces needs no listener of its own.
class Menu extends panelBehaviour(Host) {
  handleKeydown(event) {
    if (!this.hasPopoverTarget) return
    if (this.popoverTarget.contains(event.target)) {
      if (!this.isOpen) return
      // Closing hands focus back to the trigger, and the browser's Tab goes on from there.
      if (event.key === "Tab") this.close()
      else navigateMenu(event, this.popoverTarget)
    } else {
      const trigger = this.triggerTargets.find((trigger) => trigger.contains(event.target))
      if (trigger) this.openFromTrigger(event, trigger)
    }
  }

  // A disabled item (aria-disabled) takes focus so it can be found, and does nothing.
  ignoreDisabled(event) {
    if (!event.target.closest?.('[role^="menuitem"][aria-disabled="true"]')) return

    event.preventDefault()
    event.stopImmediatePropagation()
  }

  // Arrow Down opens the menu on its first item, Arrow Up on its last, beside the trigger it was
  // pressed on: a menu that several triggers share opens by the one that has focus.
  openFromTrigger(event, trigger) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return
    if (event.altKey || event.ctrlKey || event.metaKey) return

    event.preventDefault()
    this.open(trigger)
    if (this.isOpen) this.focusItem(event.key === "ArrowDown" ? 0 : -1)
  }

  toggle(event) {
    super.toggle(event)
    // Opened by keyboard, the menu takes focus on its first item.
    if (this.isOpen && event.detail === 0) this.focusItem(0)
  }

  // The item at index takes focus. A menu whose items aren't there yet (a lazy frame or a stream
  // brings them once it opens) gives it to the first to arrive, as long as focus is still on
  // the trigger or in the panel: the reader hasn't moved on.
  focusItem(index) {
    this.stopAwaiting?.()
    const panel = this.panel
    const item = menuItems(panel).at(index)
    if (item) return item.focus()

    const opener = this.opener
    const observer = new MutationObserver(() => {
      const arrived = menuItems(panel).at(index)
      if (!arrived) return
      this.stopAwaiting()
      const active = document.activeElement
      const waiting =
        active === opener ||
        active === panel ||
        (panel.contains(active) && !active.matches(MENU_ITEM))
      if (waiting) arrived.focus()
    })
    observer.observe(panel, { childList: true, subtree: true })
    this.stopAwaiting = () => {
      this.stopAwaiting = null
      observer.disconnect()
    }
  }

  closeNow(options) {
    this.stopAwaiting?.()
    super.closeNow(options)
  }

  // A checkbox item flips and leaves the menu open.
  check(event) {
    const item = event.currentTarget
    const checked = item.getAttribute("aria-checked") !== "true"
    item.setAttribute("aria-checked", String(checked))
    this.dispatch("check", { cancelable: false, target: item, detail: { checked } })
  }

  // A radio item that is a button takes the check from the others of its group, or of the menu.
  choose(event) {
    const item = event.currentTarget
    const set = item.closest('[role="group"]') ?? this.popoverTarget
    for (const radio of set.querySelectorAll('[role="menuitemradio"]'))
      radio.setAttribute("aria-checked", String(radio === item))
    this.dispatch("choose", {
      cancelable: false,
      target: item,
      detail: { value: item.value || item.dataset.value || null },
    })
    this.close()
  }
}

// A panel of free content beside its trigger. lc-popover:close fires once it has closed, however
// it closed, so a host can act on a choice made inside, such as saving a radio group's value.
class Popover extends panelBehaviour(Host) {
  // A hint (data-lc-popover-hover) also opens while a mouse rests on its trigger, and closes
  // shortly after the pointer leaves the trigger and the panel. A click while it is open from a
  // hover keeps it open, which is what that person meant; touch and keys only toggle.
  hoverIn(trigger) {
    clearTimeout(this.leaving)
    if (this.isOpen) return
    this.open(trigger)
    this.byHover = this.isOpen
  }

  hoverOut() {
    clearTimeout(this.leaving)
    if (this.byHover) this.leaving = setTimeout(() => this.close(), HOVER_DELAY)
  }

  closeNow(options) {
    clearTimeout(this.leaving)
    this.byHover = false
    super.closeNow(options)
  }

  // Opened by keyboard, the popover takes focus: on its chosen radio, its first control, or itself.
  toggle(event) {
    if (this.byHover && this.isOpen && event.detail > 0) {
      this.byHover = false
      return
    }
    super.toggle(event)
    if (!this.isOpen || event.detail !== 0) return

    const panel = this.popoverTarget
    const target =
      panel.querySelector('input[type="radio"]:checked:not(:disabled)') ||
      panel.querySelector(FOCUSABLE) ||
      panel
    target.focus({ preventScroll: true })
  }
}

const KINDS = { "lc-menu": Menu, "lc-popover": Popover }
const panels = { "lc-menu": new WeakMap(), "lc-popover": new WeakMap() }
let delegated = false

function panelOn(host, identifier) {
  let panel = panels[identifier].get(host)
  if (!panel) panels[identifier].set(host, (panel = new KINDS[identifier](host, identifier)))
  return panel
}

// The menu or popover around element, the innermost where one sits in another, with open(),
// close(), toggle() and isOpen: `panelFor(this.element)?.close()`. null where there is none.
export function panelFor(element) {
  const [identifier, host] =
    IDENTIFIERS.map((identifier) => [identifier, hostAround(element, identifier)])
      .filter(([, host]) => host)
      .sort(([, a], [, b]) => (a.contains(b) ? 1 : -1))[0] ?? []
  return host ? panelOn(host, identifier) : null
}

export function delegatePanels() {
  if (delegated) return
  delegated = true

  document.addEventListener("click", ignoreDisabled, { capture: true })
  document.addEventListener("click", clicked, { capture: true })
  document.addEventListener("keydown", keyPressed)
  document.addEventListener("pointerover", (event) => hover(event, "in"))
  document.addEventListener("pointerout", (event) => hover(event, "out"))
}

// The pointer entering or leaving a hint's trigger or panel; a pen or a finger only taps.
function hover(event, direction) {
  if (event.pointerType !== "mouse") return
  const host = hostAround(event.target, "lc-popover")
  if (!host?.hasAttribute("data-lc-popover-hover")) return

  const popover = panelOn(host, "lc-popover")
  const inPanel = (node) => popover.hasPopoverTarget && popover.popoverTarget.contains(node)
  const trigger = (node) => node?.closest?.("[aria-controls]")
  const hint = (node) => inPanel(node) || popover.isTrigger(trigger(node))
  if (direction === "in") {
    if (inPanel(event.target)) clearTimeout(popover.leaving)
    else if (hint(event.target)) popover.hoverIn(trigger(event.target))
  } else if (hint(event.target) && !hint(event.relatedTarget)) {
    popover.hoverOut()
  }
}

function ignoreDisabled(event) {
  const host = hostAround(event.target, "lc-menu")
  if (host) panelOn(host, "lc-menu").ignoreDisabled(event)
}

// Each menu around the key's target hears it, innermost first.
function keyPressed(event) {
  let host = hostAround(event.target, "lc-menu")
  while (host) {
    panelOn(host, "lc-menu").handleKeydown(event)
    host = hostAround(host.parentElement, "lc-menu")
  }
}

// --- A press, where an element's listener would have run it --------------------------------------

// A press runs each element's methods as it bubbles through that element, in its data-action's
// order: an item's lc-menu#close before the click->app#rename after it, and none once a listener
// below has stopped the press. A host opens its panel from a button of yours that names it before
// its own data-action runs. Seen from the document's capture, each element's methods are put just
// before its own listeners: on the element below it in the press's path, last, or for the element
// pressed, in its capture; methods after another click action of the element's, after its
// listeners.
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
    if (element.hasAttribute(`data-${identifier}`))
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
