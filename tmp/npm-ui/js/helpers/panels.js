import { panelBehaviour } from "./floating_panel.js"
import { menuItems, navigateMenu } from "./roving_focus.js"



const IDENTIFIERS = ["lc-menu", "lc-popover"]
const ACTIONS = ["toggle", "open", "close", "check", "choose", "toggleFromRow"]
const ACTION = /^(?:(\w[\w.:-]*)->)?(lc-menu|lc-popover)#(\w+)/
const FOCUSABLE =
  'button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]'
const HOVER_DELAY = 150
const MENU_ITEM = '[role^="menuitem"]'

const hostAround = (element, identifier) => element?.closest?.(`[data-${identifier}]`) ?? null

class Host {
  constructor(element, identifier) {
    this.element = element
    this.identifier = identifier
  }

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

class Menu extends panelBehaviour(Host) {
  handleKeydown(event) {
    if (!this.hasPopoverTarget) return
    if (this.popoverTarget.contains(event.target)) {
      if (!this.isOpen) return
      if (event.key === "Tab") this.close()
      else navigateMenu(event, this.popoverTarget)
    } else {
      const trigger = this.triggerTargets.find((trigger) => trigger.contains(event.target))
      if (trigger) this.openFromTrigger(event, trigger)
    }
  }

  ignoreDisabled(event) {
    if (!event.target.closest?.('[role^="menuitem"][aria-disabled="true"]')) return

    event.preventDefault()
    event.stopImmediatePropagation()
  }

  openFromTrigger(event, trigger) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return
    if (event.altKey || event.ctrlKey || event.metaKey) return

    event.preventDefault()
    this.open(trigger)
    if (this.isOpen) this.focusItem(event.key === "ArrowDown" ? 0 : -1)
  }

  toggle(event) {
    super.toggle(event)
    if (this.isOpen && event.detail === 0) this.focusItem(0)
  }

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

  check(event) {
    const item = event.currentTarget
    const checked = item.getAttribute("aria-checked") !== "true"
    item.setAttribute("aria-checked", String(checked))
    this.dispatch("check", { cancelable: false, target: item, detail: { checked } })
  }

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

class Popover extends panelBehaviour(Host) {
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

function keyPressed(event) {
  let host = hostAround(event.target, "lc-menu")
  while (host) {
    panelOn(host, "lc-menu").handleKeydown(event)
    host = hostAround(host.parentElement, "lc-menu")
  }
}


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

function defaultEvent(element) {
  if (element instanceof HTMLInputElement) return element.type === "submit" ? "click" : "input"
  if (element instanceof HTMLTextAreaElement) return "input"
  if (element instanceof HTMLSelectElement) return "change"
  if (element instanceof HTMLFormElement) return "submit"
  return element instanceof HTMLDetailsElement ? "toggle" : "click"
}
