import { LcController } from "../helpers/controller.js"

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
