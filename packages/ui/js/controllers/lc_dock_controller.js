import { LcController } from "lostcoords/ui/helpers/controller"
import { dockWidth, holdDockRoom } from "lostcoords/ui/helpers/dock_room"
import { watchKeyboardOpen } from "lostcoords/ui/helpers/keyboard_open"

// Hides the dock while the on-screen keyboard is open (helpers/keyboard), and keeps the page's room
// for it while it shows (helpers/dock_room).
export default class extends LcController {
  setup() {
    this.releases = [
      watchKeyboardOpen(),
      holdDockRoom(this.element, dockWidth(this.element), { button: true }),
    ]
  }

  teardown() {
    for (const release of this.releases) release()
  }
}
