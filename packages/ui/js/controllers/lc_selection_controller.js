import { Controller } from "@hotwired/stimulus"
import { isDisabled } from "lostcoords/ui/helpers/disabled"
import { navigate, rove } from "lostcoords/ui/helpers/roving_focus"

// A group of radio buttons: one selected at most. With no value nothing is selected, and the
// first option is the Tab stop. Setting the value from outside (data-lc-selection-value-value)
// moves the selection; a choice by the person dispatches lc-selection:change with { value }. The
// group has data-lc-selected while an option is selected, which a segmented track draws its fill by.
export default class extends Controller {
  static targets = ["option"]
  static values = { value: String }

  // A group rendered with an item already checked and no value takes that item's.
  initialize() {
    if (this.hasValueValue) return
    const checked = this.optionTargets.find((option) => option.ariaChecked === "true")
    if (checked) this.valueValue = checked.dataset.value
  }

  connect() {
    this.initial = this.valueValue
    this.form = this.element.closest("form")
    this.onReset = () => {
      this.valueValue = this.initial
    }
    this.form?.addEventListener("reset", this.onReset)
  }

  disconnect() {
    this.form?.removeEventListener("reset", this.onReset)
  }

  valueValueChanged() {
    const selected = this.optionTargets.find((option) => option.dataset.value === this.valueValue)
    const stop = selected ?? this.options[0]
    if (this.element.hasAttribute("data-lc-selected") !== Boolean(selected))
      this.element.toggleAttribute("data-lc-selected", Boolean(selected))
    for (const option of this.optionTargets)
      option.setAttribute("aria-checked", String(option === selected))
    rove(this.optionTargets, stop)
  }

  select(event) {
    const option = event.target.closest('[data-lc-selection-target~="option"]')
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
    return this.optionTargets.filter((option) => !isDisabled(option))
  }
}
