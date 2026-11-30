import { FloatingPanel } from "lostcoords/ui/helpers/floating_panel"

const FOCUSABLE =
  'button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]'

// A panel of free content beside its trigger. lc-popover:close fires once it has closed, however
// it closed, so a host can act on a choice made inside, such as saving a radio group's value.
export default class extends FloatingPanel {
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
