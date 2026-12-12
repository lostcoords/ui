import { LcController } from "../helpers/controller.js"
import { formatDateValue } from "../helpers/date_format.js"

export default class extends LcController {
  static attrs = { type: String, style: String, locale: String }
  static on = { input: { input: "render" }, change: { input: "render" } }

  setup() {
    this.listen(document, "lc:arrive", ({ detail }) => detail.kind === "morph" && this.render())
    this.render()
  }

  render() {
    const input = this.part("input")
    const output = this.part("input-format-output")
    if (!input || !output) return

    const text = formatDateValue(this.type, input.value, this.locale, this.style)
    if (output.textContent !== text) output.textContent = text
  }
}
