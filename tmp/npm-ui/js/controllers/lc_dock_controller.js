import { LcController } from "../helpers/controller.js"
import { dockWidth, holdDockRoom } from "../helpers/dock_room.js"
import { watchKeyboard } from "../helpers/keyboard.js"

export default class extends LcController {
  setup() {
    this.releases = [
      watchKeyboard(),
      holdDockRoom(this.element, dockWidth(this.element), { button: true }),
    ]
  }

  teardown() {
    for (const release of this.releases) release()
  }
}
