import { Controller } from "@hotwired/stimulus"
import { formatDateValue } from "lostcoords/ui/helpers/date_format"

// lc_input(format:): writes the field's value out under it in the page's locale. It renders on
// connect, on input and change, and after a morph, which puts the server's empty output back.
export default class extends Controller {
  static targets = ["input", "output"]
  static values = { type: String, style: String, locale: String }

  connect() {
    this.render()
  }

  render() {
    if (!this.hasInputTarget || !this.hasOutputTarget) return

    const text = formatDateValue(
      this.typeValue,
      this.inputTarget.value,
      this.localeValue,
      this.styleValue,
    )
    if (this.outputTarget.textContent !== text) this.outputTarget.textContent = text
  }
}
