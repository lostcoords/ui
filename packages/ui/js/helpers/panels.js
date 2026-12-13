import { composing } from "lostcoords/ui/helpers/composing"
import { panelBehaviour } from "lostcoords/ui/helpers/floating_panel"
import { menuItems, navigateMenu } from "lostcoords/ui/helpers/roving_focus"

// --- One set of listeners for every host --------------------------------------------------------

// Every lc_menu, lc_popover, lc_split_button and dock menu on the page, now and later, through
// listeners on the document: the kit renders their host with data-lc-menu or data-lc-popover, so
// a page of sixty menus costs no controller each, and one is only state (in a WeakMap) once it has
// been used. A host of yours carries the attribute too, around a panel rendered with
// trigger: false.
//
// The markup has no targets and no actions. A button whose aria-controls names the panel opens it,
// a menu item's role says what a press does (menuitem and a radio link close the menu, a checkbox
// flips, a radio button chooses), data-lc-menu-close and data-lc-popover-close close the one around
// them, and data-lc-popover-row on a host opens it from a click anywhere on the row. No Stimulus
// controller runs them: panelFor(element) is the way to reach one from your code.
// `import "lostcoords/ui"` loads this once their markup is on the page (helpers/features) and
// calls delegatePanels; calling it again does nothing.

const IDENTIFIERS = ["lc-menu", "lc-popover"]
const HOSTS = "[data-lc-menu], [data-lc-popover]"
const FOCUSABLE =
  'button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]'
const HOVER_DELAY = 150
const MENU_ITEM = '[role^="menuitem"]'

const hostAround = (element, identifier) => element?.closest?.(`[data-${identifier}]`) ?? null

// A host run from the document, with what a floating panel needs: its element, a dispatch and its
// panel.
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

  // The popover element of this host, not of a menu or popover inside it.
  get panel() {
    return (
      [...this.element.querySelectorAll("[popover]")].find(
        (element) => element.parentElement?.closest(HOSTS) === this.element,
      ) ?? null
    )
  }
}

// The ARIA menu button. The menu is one Tab stop: arrows move between its items, and Tab closes
// it and moves on from the trigger. Keys are heard on the document, so a trigger or panel that a
// morph replaces needs no listener of its own.
class Menu extends panelBehaviour(Host) {
  handleKeydown(event) {
    const panel = this.panel
    if (!panel) return
    if (panel.contains(event.target)) {
      if (!this.isOpen) return
      // Closing hands focus back to the trigger, and the browser's Tab goes on from there.
      if (event.key === "Tab") this.close()
      else navigateMenu(event, panel)
    } else {
      const trigger = this.triggers.find((trigger) => trigger.contains(event.target))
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

  toggle(event, trigger) {
    super.toggle(event, trigger)
    // Opened by keyboard, the menu takes focus on its first item.
    if (this.isOpen && event.detail === 0) this.focusItem(0)
  }

  // The item at index takes focus. A menu whose items aren't there yet (a lazy frame or a stream
  // brings them once it opens) gives it to the first to arrive, as long as focus is still on
  // the trigger or in the panel: the reader hasn't moved on.
  focusItem(index) {
    this.stopAwaiting?.()
    const panel = this.shown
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
    const set = item.closest('[role="group"]') ?? this.panel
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
  toggle(event, trigger) {
    if (this.byHover && this.isOpen && event.detail > 0) {
      this.byHover = false
      return
    }
    super.toggle(event, trigger)
    if (!this.isOpen || event.detail !== 0) return

    const panel = this.panel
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
  const inPanel = (node) => popover.panel?.contains(node)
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
  if (composing(event)) return
  let host = hostAround(event.target, "lc-menu")
  while (host) {
    panelOn(host, "lc-menu").handleKeydown(event)
    host = hostAround(host.parentElement, "lc-menu")
  }
}

// --- A press, where an element's listener would have run it --------------------------------------

// The kit's step for a press runs as it bubbles through the element it belongs to, before that
// element's own listeners, and not at all once a listener below has stopped the press: an item's
// close before the app's click handler on it. Seen from the document's capture, each element's steps
// are put on the element below it in the press's path, last, or for the element pressed, in its
// capture.
let placed = []

function clicked(event) {
  for (const [node, listener, capture] of placed)
    node.removeEventListener("click", listener, capture)
  placed = []

  const path = event.composedPath().filter((node) => node instanceof Element)
  path.forEach((element, index) => {
    const steps = stepsOn(element)
    if (!steps.length) return
    if (index === 0) place(element, true, event, steps)
    else place(path[index - 1], false, event, steps)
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

// What a press on element does, in order.
function stepsOn(element) {
  const steps = []
  const run = (identifier, method, host = hostAround(element, identifier)) =>
    steps.push((event) => {
      if (!host) return
      panelOn(host, identifier)[method]({
        type: event.type,
        target: event.target,
        currentTarget: element,
        detail: event.detail,
        preventDefault: () => event.preventDefault(),
      })
    })

  for (const identifier of IDENTIFIERS)
    if (element.hasAttribute(`data-${identifier}`)) run(identifier, "openFromControl", element)
  if (element.hasAttribute("data-lc-popover-row")) run("lc-popover", "toggleFromRow", element)
  const role = element.getAttribute("role")
  if (role?.startsWith("menuitem")) {
    // A radio button chooses; a link or a form's button leaves, as an option does.
    if (role === "menuitemcheckbox") run("lc-menu", "check")
    else if (role === "menuitemradio" && element.matches('button[type="button"]'))
      run("lc-menu", "choose")
    else run("lc-menu", "close")
  }
  for (const identifier of IDENTIFIERS)
    if (element.hasAttribute(`data-${identifier}-close`)) run(identifier, "close")
  return steps
}
