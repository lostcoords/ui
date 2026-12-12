import { LcController } from "lostcoords/ui/helpers/controller"

// lc_input and lc_textarea with char_count: writes how many characters the field holds under it,
// out of its maxlength when it has one ("12 / 80"). The server renders it where the value is known;
// this renders on connect, on input and change, and after a morph, which puts the server's count
// back. The count is the string's length, as maxlength counts it.
export default class extends LcController {
  static on = {
    input: { input: "render", textarea: "render" },
    change: { input: "render", textarea: "render" },
  }

  setup() {
    this.listen(document, "lc:arrive", ({ detail }) => detail.kind === "morph" && this.render())
    this.render()
  }

  render() {
    const input = this.part("input") ?? this.part("textarea")
    const output = this.part("char-count-output")
    if (!input || !output) return

    const { value, maxLength } = input
    const text = maxLength >= 0 ? `${value.length} / ${maxLength}` : String(value.length)
    if (output.textContent !== text) output.textContent = text
  }
}
