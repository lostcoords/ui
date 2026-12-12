import { Controller } from "@hotwired/stimulus"
import { isDisabled } from "./disabled.js"
import { holdScroll, registerDismissable } from "./dismiss_stack.js"
import { settleFocus } from "./focus.js"
import { keepThroughMorph } from "./morph.js"
import { anchorsWork, place } from "./place.js"
import { afterExit, hidePopover, isPopoverOpen, showPopover } from "./top_layer.js"

const BEFORE_OPEN = "lc:before-open"

export const panelBehaviour = (Base) =>
  class extends Base {
    static closesOnFocusOut = true
    static places = true

    constructor(...args) {
      super(...args)
      this.closeForOther = (event) => {
        const source = event.detail?.source
        if (source !== this && !this.element.contains(source?.element)) this.close()
      }
      this.closeOnFocusOut = (event) => {
        if (event.relatedTarget && !this.element.contains(event.relatedTarget)) this.close()
      }
    }

    openFromControl(event) {
      const control = event.target.closest?.("[aria-controls]")
      if (!control || this.triggerTargets.includes(control) || !this.controls(control)) return
      this.toggle({
        currentTarget: control,
        detail: event.detail,
        preventDefault: () => event.preventDefault(),
      })
    }

    toggle(event) {
      if (isDisabled(event?.currentTarget)) return
      event?.preventDefault()
      const trigger = event?.currentTarget
      const opener = this.isTrigger(trigger) ? trigger : undefined
      if (this.isOpen && opener && opener !== this.opener) {
        this.closeNow({ immediate: true })
        this.open(opener)
      } else if (this.isOpen) {
        this.close()
      } else {
        this.open(opener)
      }
    }

    isTrigger(element) {
      return (
        element instanceof Element &&
        (this.triggerTargets.includes(element) || this.controls(element))
      )
    }

    controls(element) {
      if (!this.hasPopoverTarget || !this.popoverTarget.id) return false
      if (!this.element.contains(element) || this.popoverTarget.contains(element)) return false
      return (element.getAttribute("aria-controls") ?? "")
        .split(/\s+/)
        .includes(this.popoverTarget.id)
    }

    get firstTrigger() {
      if (this.hasTriggerTarget) return this.triggerTarget
      return (
        [...this.element.querySelectorAll("[aria-controls]")].find((element) =>
          this.controls(element),
        ) ?? null
      )
    }

    toggleFromRow(event) {
      if (this.popoverTarget.contains(event.target)) return
      if (event.target.closest("a, button, input, select, textarea, [data-lc-menu-ignore]")) return

      this.toggle(event)
    }

    open(opener) {
      if (this.isOpen) return
      const request = this.dispatch("before-open", {
        cancelable: true,
        detail: { panel: this.popoverTarget, opener: opener instanceof Element ? opener : null },
      })
      if (request.defaultPrevented) return
      this.trigger = this.isTrigger(opener) ? opener : this.firstTrigger
      this.opener = opener instanceof Element ? opener : this.trigger
      this.panel = this.popoverTarget

      document.dispatchEvent(new CustomEvent(BEFORE_OPEN, { detail: { source: this } }))
      showPopover(this.panel)
      const stopPlacing = this.constructor.places ? place(this.panel, this.opener) : () => {}
      const releaseScroll = this.constructor.places && !anchorsWork() ? holdScroll() : () => {}
      this.setExpanded(true)

      document.addEventListener(BEFORE_OPEN, this.closeForOther)
      if (this.constructor.closesOnFocusOut)
        this.element.addEventListener("focusout", this.closeOnFocusOut)
      const releases = [
        keepThroughMorph(this.panel, ["style", "data-placed", "data-closing"]),
        this.trigger ? keepThroughMorph(this.trigger, ["aria-expanded"]) : () => {},
        registerDismissable({
          element: this.element,
          close: () => this.close(),
          restoreFocus: () => this.focusOnClose?.focus({ preventScroll: true }),
          leave: () => this.closeNow({ immediate: true }),
          removed: () => this.closeNow({ immediate: true }),
        }),
        stopPlacing,
        releaseScroll,
      ]
      this.release = () => {
        this.release = null
        document.removeEventListener(BEFORE_OPEN, this.closeForOther)
        this.element.removeEventListener("focusout", this.closeOnFocusOut)
        for (const release of releases) release()
      }
      this.dispatch("open", { cancelable: false })
    }

    close() {
      this.closeNow()
    }

    closeNow({ immediate = false } = {}) {
      if (!this.release) return

      const panel = this.panel
      const heldFocus = !immediate && panel.contains(document.activeElement)
      this.release()
      if (immediate) hidePopover(panel)
      else afterExit(panel, () => hidePopover(panel))

      if (heldFocus) {
        this.focusOnClose?.focus({ preventScroll: true })
        settleFocus()
      }
      this.setExpanded(false)
      this.dispatch("close", { cancelable: false })
    }

    setExpanded(open) {
      if (!this.trigger || this.trigger.getAttribute("aria-haspopup") === "dialog") return
      this.trigger.setAttribute("aria-expanded", String(open))
    }

    get isOpen() {
      return Boolean(this.release) && isPopoverOpen(this.panel)
    }

    get focusOnClose() {
      return this.opener
    }
  }

export class FloatingPanel extends panelBehaviour(Controller) {
  static targets = ["trigger", "popover"]

  initialize() {
    this.element.addEventListener("click", (event) => this.openFromControl(event))
  }

  disconnect() {
    this.closeNow({ immediate: true })
  }
}
