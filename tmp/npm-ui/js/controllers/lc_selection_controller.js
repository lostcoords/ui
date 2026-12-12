import { LcController } from "../helpers/controller.js"
import { isDisabled } from "../helpers/disabled.js"
import { navigate, rove } from "../helpers/roving_focus.js"

export default class extends LcController {
  static values = { value: String }
  static on = {
    click: { "toggle-group-item": "select" },
    keydown: { "toggle-group-item": "navigate" },
  }

  initialize() {
    if (this.hasValueValue) return
    const checked = this.items.find((option) => option.ariaChecked === "true")
    if (checked) this.valueValue = checked.dataset.value
  }

  setup() {
    const initial = this.valueValue
    const form = this.element.closest("form")
    if (form)
      this.listen(form, "reset", () => {
        this.valueValue = initial
      })
  }

  get items() {
    return this.parts("toggle-group-item")
  }

  valueValueChanged() {
    const selected = this.items.find((option) => option.dataset.value === this.valueValue)
    const stop = selected ?? this.options[0]
    if (this.element.hasAttribute("data-lc-selected") !== Boolean(selected))
      this.element.toggleAttribute("data-lc-selected", Boolean(selected))
    for (const option of this.items)
      option.setAttribute("aria-checked", String(option === selected))
    rove(this.items, stop)
  }

  select(_event, option) {
    if (this.options.includes(option)) this.choose(option)
  }

  navigate(event) {
    const option = navigate(event, this.options, { orientation: "both", wrap: true })
    if (option) this.choose(option)
  }

  choose(option) {
    if (option.dataset.value === this.valueValue) return
    this.valueValue = option.dataset.value
    this.dispatch("change", { cancelable: false, detail: { value: option.dataset.value } })
  }

  get options() {
    return this.items.filter((option) => !isDisabled(option))
  }
}
