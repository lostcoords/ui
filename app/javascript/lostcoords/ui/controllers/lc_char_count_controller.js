import { Controller } from "@hotwired/stimulus"

// lc_input and lc_textarea with char_count: writes how many characters the field holds under it,
// out of its maxlength when it has one ("12 / 80"). The server renders it where the value is known;
// this renders on connect, on input and change, and after a morph, which puts the server's count
// back. The count is the string's length, as maxlength counts it.
export default class extends Controller {
  static targets = ["input", "output"]

  connect() {
    this.render()
  }

  render() {
    if (!this.hasInputTarget || !this.hasOutputTarget) return

    const { value, maxLength } = this.inputTarget
    const text = maxLength >= 0 ? `${value.length} / ${maxLength}` : String(value.length)
    if (this.outputTarget.textContent !== text) this.outputTarget.textContent = text
  }
}
