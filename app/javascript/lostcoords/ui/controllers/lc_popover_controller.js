import { FloatingPanel } from "lostcoords/ui/helpers/floating_panel"

// Dispatches lc-popover:closed once the popover has closed, however it closed, so a host can act on
// a choice made inside, such as saving a radio group's value.
export default class extends FloatingPanel {
  afterClose() {
    this.dispatch("closed")
  }

  toggle(event) {
    super.toggle(event)
    if (this.isOpen && event.detail === 0) {
      const selected = this.popoverTarget.querySelector(
        'input[type="radio"]:checked:not(:disabled)',
      )
      const first = this.popoverTarget.querySelector(
        'button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]:not(input[type="hidden"])',
      )
      const target = selected || first || this.popoverTarget
      target.focus({ preventScroll: true })
    }
  }
}
