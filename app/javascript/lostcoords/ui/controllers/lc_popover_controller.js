import { FloatingPanel } from "lostcoords/ui/helpers/floating_panel"
import { popoverBehaviour, trackConnected } from "lostcoords/ui/helpers/panel_behaviours"

// The popover as a Stimulus controller, on a host with data-controller="lc-popover": the kit's own
// by default, or one of yours. With config.lostcoords_ui.delegated_panels on, the kit renders its
// popovers with data-lc-popover instead, which helpers/panels runs from the document with no
// controller each; the behaviour is the same code (popoverBehaviour), and panelFor reaches either.
export default class extends popoverBehaviour(FloatingPanel) {
  connect() {
    trackConnected(this, true)
  }

  disconnect() {
    trackConnected(this, false)
    super.disconnect()
  }
}
