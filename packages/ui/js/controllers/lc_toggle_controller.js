import { LcController } from "lostcoords/ui/helpers/controller"
import { isDisabled } from "lostcoords/ui/helpers/disabled"

export default class extends LcController {
  static on = { click: { "": "toggle" } }

  toggle() {
    if (isDisabled(this.element)) return

    const pressed = this.element.getAttribute("aria-pressed") !== "true"
    this.element.setAttribute("aria-pressed", String(pressed))
    this.dispatch("change", { cancelable: false, detail: { pressed } })
  }
}
