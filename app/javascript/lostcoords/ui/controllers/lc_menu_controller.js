import { FloatingPanel } from "lostcoords/ui/helpers/floating_panel"
import { menuBehaviour, trackConnected } from "lostcoords/ui/helpers/panel_behaviours"

// The menu as a Stimulus controller, on a host with data-controller="lc-menu": the kit's own by
// default, or one of yours. With config.lostcoords_ui.delegated_panels on, the kit renders its
// menus with data-lc-menu instead, which helpers/panels runs from the document with no controller
// each; the behaviour is the same code (menuBehaviour), and panelFor reaches either.
export default class extends menuBehaviour(FloatingPanel) {
  // Keys are heard on the host, so a trigger or panel that a morph replaces needs no listener of its own.
  connect() {
    trackConnected(this, true)
    this.keydown = (event) => this.handleKeydown(event)
    this.click = (event) => this.ignoreDisabled(event)
    this.element.addEventListener("keydown", this.keydown)
    this.element.addEventListener("click", this.click, true)
  }

  disconnect() {
    trackConnected(this, false)
    this.element.removeEventListener("keydown", this.keydown)
    this.element.removeEventListener("click", this.click, true)
    super.disconnect()
  }
}
