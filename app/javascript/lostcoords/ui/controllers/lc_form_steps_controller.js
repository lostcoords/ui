import { Controller } from "@hotwired/stimulus"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"
import { isTextEntry } from "lostcoords/ui/helpers/roving_focus"

// lc_form_steps: one form, a step on screen at a time. Next checks the shown step's fields with
// the browser's own constraint validation; Back keeps every value, since a hidden step stays in
// the form and submits with it. The URL's hash names the step, written with replaceState so Back
// and Turbo's restoration keep working. The server renders every step showing, so the form works
// as one long form until this connects.
export default class extends Controller {
  static targets = ["step", "stepper", "nav", "back", "next"]
  static values = { current: Number }

  connect() {
    const buttons = [...this.navTargets, ...this.backTargets, ...this.nextTargets]
    this.releases = [
      ...[...this.stepTargets, ...buttons].map((element) => keepThroughMorph(element, ["hidden"])),
      ...this.items.map((item) => keepThroughMorph(item, ["data-state"])),
      ...this.links.map((link) => keepThroughMorph(link, ["aria-current"])),
    ]
    for (const button of buttons) button.hidden = false
    this.index = undefined
    this.show(this.start(), { focus: false })
    this.settle = () => {
      const invalid = this.firstInvalidStep()
      if (invalid >= 0) this.show(invalid, { focus: false })
    }
    // A failed submit's response, morphed in, marks its fields invalid; show the first of them.
    document.addEventListener("turbo:morph", this.settle)
  }

  disconnect() {
    document.removeEventListener("turbo:morph", this.settle)
    for (const release of this.releases) release()
  }

  next() {
    const field = this.firstInvalidField(this.index)
    if (field) field.reportValidity()
    else this.show(Math.min(this.index + 1, this.stepTargets.length - 1))
  }

  back() {
    this.show(Math.max(this.index - 1, 0))
  }

  // A link in the stepper: back to a done step at once, forward only past steps whose fields are
  // valid, stopping at the first that isn't.
  jump(event) {
    const link = event.target.closest?.('a[data-slot="stepper-link"]')
    if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey) return
    const target = this.indexFor(link.hash)
    if (target < 0) return
    event.preventDefault()
    for (let index = this.index; index < target; index++) {
      const field = this.firstInvalidField(index)
      if (field) {
        this.show(index, { focus: false })
        field.reportValidity()
        return
      }
    }
    this.show(target)
  }

  // Enter in a field submits its form; on a middle step it presses Next instead. An IME's Enter
  // confirms the text and is left alone.
  enter(event) {
    // Safari sends the IME's confirming Enter with isComposing false, and keyCode 229.
    if (event.key !== "Enter" || event.defaultPrevented || event.isComposing) return
    if (event.keyCode === 229) return
    if (!(event.target instanceof HTMLInputElement) || !isTextEntry(event.target)) return
    if (this.index === this.stepTargets.length - 1) return
    event.preventDefault()
    this.next()
  }

  // The browser checks every field as the form submits, and fires invalid on each one that fails
  // before it focuses the first; that one may be on a hidden step, which is shown first.
  reveal(event) {
    if (this.revealing) return
    this.revealing = true
    setTimeout(() => {
      this.revealing = false
    })
    const index = this.stepTargets.findIndex((step) => step.contains(event.target))
    if (index >= 0 && index !== this.index) this.show(index, { focus: false })
  }

  show(index, { focus = true } = {}) {
    const previous = this.index
    this.index = index
    this.stepTargets.forEach((step, position) => {
      if (step.hidden !== (position !== index)) step.hidden = position !== index
    })
    this.items.forEach((item, position) => {
      const state = position < index ? "done" : position === index ? "current" : "upcoming"
      if (item.dataset.state !== state) item.dataset.state = state
    })
    this.links.forEach((link, position) => {
      if (position === index) link.setAttribute("aria-current", "step")
      else link.removeAttribute("aria-current")
    })
    if (previous === undefined || previous === index) return

    const step = this.stepTargets[index]
    if (step.id && location.hash !== `#${step.id}`)
      history.replaceState(history.state, "", `#${step.id}`)
    if (focus) step.focus()
    this.dispatch("change", { detail: { index, id: step.id } })
  }

  // The first step with a field the server marked invalid; else the server's current:; else the
  // step the hash names, as far as the steps before it are valid; else the first.
  start() {
    const invalid = this.firstInvalidStep()
    if (invalid >= 0) return invalid
    const last = this.stepTargets.length - 1
    if (this.hasCurrentValue) return Math.max(0, Math.min(this.currentValue, last))
    const target = this.indexFor(location.hash)
    if (target < 0) return 0
    for (let index = 0; index < target; index++) if (this.firstInvalidField(index)) return index
    return target
  }

  firstInvalidStep() {
    return this.stepTargets.findIndex((step) => step.querySelector('[aria-invalid="true"]'))
  }

  // validity, not checkValidity(): reading it fires no invalid event.
  firstInvalidField(index) {
    return [...this.stepTargets[index].elements].find(
      (field) => field.willValidate && !field.validity.valid,
    )
  }

  indexFor(hash) {
    if (!hash || hash.length < 2) return -1
    const element = document.getElementById(decodeURIComponent(hash.slice(1)))
    return element ? this.stepTargets.findIndex((step) => step.contains(element)) : -1
  }

  get items() {
    return this.hasStepperTarget
      ? [...this.stepperTarget.querySelectorAll(':scope > [data-slot="stepper-step"]')]
      : []
  }

  get links() {
    return this.items.map((item) => item.querySelector('[data-slot="stepper-link"]'))
  }
}
