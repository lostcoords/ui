import { LcController } from "lostcoords/ui/helpers/controller"
import { formatDateValue } from "lostcoords/ui/helpers/date_format"

import { onFormReset } from "lostcoords/ui/helpers/form_reset"

// lc_input(format:): writes the field's value out under it in the page's locale. It renders on
// connect, on input and change, and after a morph, which puts the server's empty output back.
export default class extends LcController {
  static attrs = { type: String, style: String, locale: String }
  static on = { input: { input: "render" }, change: { input: "render" } }

  setup() {
    onFormReset(
      this,
      () => this.part("input"),
      () => this.render(),
    )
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
