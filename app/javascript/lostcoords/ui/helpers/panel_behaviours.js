import { menuItems, navigateMenu } from "lostcoords/ui/helpers/roving_focus"

// What a menu and a popover do beyond a floating panel (helpers/floating_panel): mixins that the
// lc-menu and lc-popover controllers and the hosts helpers/panels runs from the document share.

// The lc-menu and lc-popover controllers connected now, by host and identifier, for panelFor
// (helpers/panels) to find without the Stimulus application.
const connected = new WeakMap()

export function connectedPanel(host, identifier) {
  return connected.get(host)?.get(identifier) ?? null
}

// For the controllers' connect and disconnect.
export function trackConnected(controller, on) {
  const { element, identifier } = controller
  let byIdentifier = connected.get(element)
  if (!byIdentifier) connected.set(element, (byIdentifier = new Map()))
  if (on) byIdentifier.set(identifier, controller)
  else if (byIdentifier.get(identifier) === controller) byIdentifier.delete(identifier)
}

const FOCUSABLE =
  'button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]'
const MENU_ITEM = '[role^="menuitem"]'

// The ARIA menu button. The menu is one Tab stop: arrows move between its items, and Tab closes
// it and moves on from the trigger. Keys are heard on the host, so a trigger or panel that a morph
// replaces needs no listener of its own.
export const menuBehaviour = (Base) =>
  class extends Base {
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
      this.dispatch("check", { target: item, detail: { checked } })
    }

    // A radio item that is a button takes the check from the others of its group, or of the menu.
    choose(event) {
      const item = event.currentTarget
      const set = item.closest('[role="group"]') ?? this.popoverTarget
      for (const radio of set.querySelectorAll('[role="menuitemradio"]'))
        radio.setAttribute("aria-checked", String(radio === item))
      this.dispatch("choose", {
        target: item,
        detail: { value: item.value || item.dataset.value || null },
      })
      this.close()
    }
  }

// A panel of free content beside its trigger. lc-popover:close fires once it has closed, however
// it closed, so a host can act on a choice made inside, such as saving a radio group's value.
export const popoverBehaviour = (Base) =>
  class extends Base {
    // Opened by keyboard, the popover takes focus: on its chosen radio, its first control, or itself.
    toggle(event) {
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
