import { Controller } from "@hotwired/stimulus"
import { dockWidth, holdDockRoom } from "lostcoords/ui/helpers/dock_room"
import { watchKeyboard } from "lostcoords/ui/helpers/keyboard"

// Hides the dock while the on-screen keyboard is open (helpers/keyboard), and keeps the page's room
// for it while it shows (helpers/dock_room).
export default class extends Controller {
  connect() {
    this.releases = [
      watchKeyboard(),
      holdDockRoom(this.element, dockWidth(this.element), { button: true }),
    ]
  }

  disconnect() {
    for (const release of this.releases) release()
  }
}
