import { LcController } from "lostcoords/ui/helpers/controller"
import { isDisabled } from "lostcoords/ui/helpers/disabled"
import { onFormReset } from "lostcoords/ui/helpers/form_reset"
import { navigate, rove } from "lostcoords/ui/helpers/roving_focus"

// A group of radio buttons: one selected at most. With no value nothing is selected, and the
// first option is the Tab stop. Setting the value from outside (data-lc-selection-value-value)
// moves the selection; a choice by the person dispatches lc-selection:change with { value }. The
// group has data-lc-selected while an option is selected, which a segmented track draws its fill by.
export default class extends LcController {
  static values = { value: String }
  static on = {
    click: { "toggle-group-item": "select" },
    keydown: { "toggle-group-item": "navigate" },
  }

  // A group rendered with an item already checked and no value takes that item's.
  initialize() {
    if (this.hasValueValue) return
    const checked = this.items.find((option) => option.ariaChecked === "true")
    if (checked) this.valueValue = checked.dataset.value
  }

  setup() {
    const initial = this.valueValue
    onFormReset(
      this,
      () => this.items[0],
      () => {
        this.valueValue = initial
      },
    )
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

  // All four arrows move and select, wrapping at the ends; Left and Right follow the text
  // direction.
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
