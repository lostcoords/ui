import { LcController } from "lostcoords/ui/helpers/controller"
import { isDisabled } from "lostcoords/ui/helpers/disabled"
import { holdScroll, registerDismissable } from "lostcoords/ui/helpers/dismiss_stack"
import { settleFocus } from "lostcoords/ui/helpers/focus"
import { host } from "lostcoords/ui/helpers/host"
import { anchorsWork, place } from "lostcoords/ui/helpers/place"
import { afterExit, hidePopover, isPopoverOpen, showPopover } from "lostcoords/ui/helpers/top_layer"

const BEFORE_OPEN = "lc:before-open"

// A panel beside its trigger: a menu, a popover. The panel is a popover="manual" element, open
// while :popover-open, and place() ties it to what opened it: in CSS where the browser can, so it
// scrolls with the page, and elsewhere once, with the page held still while it is open. Escape,
// Back, a press outside and focus moving elsewhere close it, and so does another panel opening.
// The host dispatches <identifier>:before-open first, with { panel, opener }, which a listener may
// cancel or use to fill the panel, then <identifier>:open and <identifier>:close after the change.
//
// Any button in the host whose aria-controls names the panel is a trigger too, so one panel can
// have several: the one pressed is the opener, the panel opens beside it and focus returns to it.
//
// The behaviour runs on anything with a host element, its identifier, a dispatch and a `panel`
// getter: FloatingPanel, an LcController, and the menus and popovers helpers/panels runs from the
// document. Its triggers are the buttons whose aria-controls names the panel, and what the host
// adds in `ownTriggers`.
//
// Teardown (disconnect, a page leave, a host removed) never reads a part: a morph moves a panel's
// id-carrying trigger and panel into another host before the emptied one disconnects, so a read
// there would find nothing and leave the rest of the teardown undone. It closes the panel it
// opened (`shown`).
export const panelBehaviour = (Base) =>
  class extends Base {
    // A panel that hands focus elsewhere while it stays open sets this to false.
    static closesOnFocusOut = true
    // A panel that its stylesheet places sets this to false.
    static places = true

    constructor(...args) {
      super(...args)
      this.closeForOther = (event) => {
        // A panel opened inside this one (a menu in a popover form) keeps it open.
        const source = event.detail?.source
        if (source !== this && !this.element.contains(source?.element)) this.close()
      }
      // Focus that moved to something outside closes the panel. Focus lost to nothing (a press on
      // text inside the panel) does not, and a press outside is the dismiss stack's to close.
      this.closeOnFocusOut = (event) => {
        if (event.relatedTarget && !this.element.contains(event.relatedTarget)) this.close()
      }
    }

    // The triggers the host's own listeners toggle; every other is named by aria-controls alone.
    get ownTriggers() {
      return []
    }

    // Every button of the host that names the panel opens it.
    openFromControl(event) {
      const control = event.target.closest?.("[aria-controls]")
      if (!control || this.ownTriggers.includes(control) || !this.controls(control)) return
      this.toggle({
        currentTarget: control,
        detail: event.detail,
        preventDefault: () => event.preventDefault(),
      })
    }

    // A press on another trigger of an open panel that several share moves the panel to it, as a
    // fresh open that lc-popover:before-open fills for it, rather than closing it.
    toggle(event, trigger = event?.currentTarget) {
      if (isDisabled(trigger)) return
      event?.preventDefault()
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

    // Whether element opens this panel: one of its own triggers, or a button in the host that names it.
    isTrigger(element) {
      return (
        element instanceof Element && (this.ownTriggers.includes(element) || this.controls(element))
      )
    }

    controls(element) {
      const panel = this.panel
      if (!panel?.id) return false
      if (!this.element.contains(element) || panel.contains(element)) return false
      return (element.getAttribute("aria-controls") ?? "").split(/\s+/).includes(panel.id)
    }

    // The triggers, in document order.
    get triggers() {
      const named = [...this.element.querySelectorAll("[aria-controls]")].filter((element) =>
        this.controls(element),
      )
      return [...new Set([...this.ownTriggers, ...named])]
    }

    // The first trigger, null where there is none.
    get trigger() {
      return this.triggers[0] ?? null
    }

    // A host that is a whole row opens its panel from a click anywhere on the row except its controls.
    toggleFromRow(event) {
      if (this.panel.contains(event.target)) return
      if (event.target.closest("a, button, input, select, textarea, [data-lc-menu-ignore]")) return

      this.toggle(event)
    }

    open(opener) {
      if (this.isOpen) return
      const request = this.dispatch("before-open", {
        cancelable: true,
        detail: { panel: this.panel, opener: opener instanceof Element ? opener : null },
      })
      if (request.defaultPrevented) return
      this.pressed = this.isTrigger(opener) ? opener : this.trigger
      this.opener = opener instanceof Element ? opener : this.pressed
      this.shown = this.panel

      document.dispatchEvent(new CustomEvent(BEFORE_OPEN, { detail: { source: this } }))
      showPopover(this.shown)
      const stopPlacing = this.constructor.places ? place(this.shown, this.opener) : () => {}
      const releaseScroll = this.constructor.places && !anchorsWork() ? holdScroll() : () => {}
      this.setExpanded(true)

      document.addEventListener(BEFORE_OPEN, this.closeForOther)
      if (this.constructor.closesOnFocusOut)
        this.element.addEventListener("focusout", this.closeOnFocusOut)
      // A refresh morphs against server HTML, which carries neither the panel's place nor its state.
      const releases = [
        host.keep(this.shown, ["style", "data-placed", "data-closing"]),
        this.pressed ? host.keep(this.pressed, ["aria-expanded"]) : () => {},
        registerDismissable({
          element: this.element,
          close: () => this.close(),
          restoreFocus: () => this.focusOnClose?.focus({ preventScroll: true }),
          leave: () => this.closeNow({ immediate: true }),
          // A stream or a morph took the host off the page while it was open.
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

    // immediate: true skips the exit, for a panel whose page or host is going away.
    closeNow({ immediate = false } = {}) {
      if (!this.release) return

      const panel = this.shown
      // Focus left on a hidden item would fall to the body: a panel closed from inside, such as by
      // choosing a menu item, hands focus back to what opened it.
      const heldFocus = !immediate && panel.contains(document.activeElement)
      // The panel stays where it was placed while it leaves.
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

    // A menu or popover trigger says whether its panel is open. A dialog's opener says nothing: the
    // dialog announces itself, and while it is modal the opener behind it can't be read.
    setExpanded(open) {
      if (!this.pressed || this.pressed.getAttribute("aria-haspopup") === "dialog") return
      this.pressed.setAttribute("aria-expanded", String(open))
    }

    get isOpen() {
      return Boolean(this.release) && isPopoverOpen(this.shown)
    }

    get focusOnClose() {
      return this.opener
    }
  }

// The panel as a controller, for a panel of an app's own that extends it. Its parts are slots: the
// trigger is `panel-trigger` and the panel `panel`; a click on the trigger toggles it. A subclass
// adds its own slots to `static on`.
export class FloatingPanel extends panelBehaviour(LcController) {
  static on = {
    click: { "panel-trigger": "toggle", "": "openFromControl" },
  }

  teardown() {
    this.closeNow({ immediate: true })
  }

  get panel() {
    return this.part("panel")
  }

  get ownTriggers() {
    return this.parts("panel-trigger")
  }
}
