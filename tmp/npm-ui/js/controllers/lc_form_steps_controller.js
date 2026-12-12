import { LcController } from "../helpers/controller.js"
import { isTextEntry } from "../helpers/roving_focus.js"

export default class extends LcController {
  static attrs = { current: { type: Number, default: -1 } }
  static on = {
    click: { "stepper-link": "jump", "form-steps-back": "back", "form-steps-next": "next" },
    keydown: { "": "enter" },
    invalid: { "": "reveal" },
  }

  disabledBy = new WeakMap()

  setup() {
    this.form = this.element.closest("form") ?? this.element
    this.steps = this.parts("form-steps-step")
    const buttons = ["form-steps-nav", "form-steps-back", "form-steps-next"].flatMap((slot) =>
      this.parts(slot),
    )
    this.keepAttributes([...this.steps, ...buttons], ["hidden"])
    this.keepAttributes(this.items, ["data-state", "hidden"])
    this.keepAttributes(this.links, ["aria-current"])
    this.keepAttributes(this.steps, ["data-current"])
    for (const button of buttons) button.hidden = false
    this.index = undefined
    this.skip()
    this.show(this.start(), { focus: false })
    this.listen(document, "lc:arrive", ({ detail }) => {
      if (detail.kind !== "morph" || detail.target !== document) return
      this.steps = this.parts("form-steps-step")
      this.skip()
      const invalid = this.firstInvalidStep()
      if (invalid >= 0) this.show(invalid, { focus: false })
    })
    this.watch = new MutationObserver(() => this.hold())
    this.watch.observe(this.form, { subtree: true, childList: true, attributes: true })
    this.listen(this.form, "input", () => this.hold())
    this.listen(this.form, "change", () => this.hold())
    this.hold()
  }

  teardown() {
    this.watch.disconnect()
  }

  next() {
    if (!this.ready(this.index)) return
    const field = this.firstInvalidField(this.index)
    if (field) return field.reportValidity()
    this.skip()
    const next = this.nearest(this.index + 1, 1)
    if (next >= 0) this.show(next)
  }

  back() {
    this.skip()
    const previous = this.nearest(this.index - 1, -1)
    if (previous >= 0) this.show(previous)
  }

  jump(event, link) {
    if (link.localName !== "a" || link.closest('[data-slot="stepper"]') !== this.part("stepper"))
      return
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey) return
    const target = this.indexFor(link.hash)
    if (target < 0) return
    event.preventDefault()
    this.skip()
    if (this.steps[target].disabled) return
    for (let index = this.index; index < target; index++) {
      if (!this.ready(index)) {
        this.show(index, { focus: false })
        return
      }
      const field = this.firstInvalidField(index)
      if (field) {
        this.show(index, { focus: false })
        field.reportValidity()
        return
      }
    }
    this.show(target)
  }

  enter(event) {
    if (event.key !== "Enter" || event.defaultPrevented || event.isComposing) return
    if (event.keyCode === 229) return
    if (!(event.target instanceof HTMLInputElement) || !isTextEntry(event.target)) return
    const button = this.steps[this.index].querySelector("[data-lc-step-enter]")
    if (button) {
      event.preventDefault()
      return button.click()
    }
    if (this.nearest(this.index + 1, 1) < 0) return
    event.preventDefault()
    this.next()
  }

  reveal(event) {
    if (this.revealing) return
    this.revealing = true
    setTimeout(() => {
      this.revealing = false
    })
    const index = this.steps.findIndex((step) => step.contains(event.target))
    if (index >= 0 && index !== this.index) this.show(index, { focus: false })
  }

  show(index, { focus = true } = {}) {
    const previous = this.index
    this.index = index
    this.steps.forEach((step, position) => {
      if (step.hidden !== (position !== index)) step.hidden = position !== index
      if (step.hasAttribute("data-current") !== (position === index))
        step.toggleAttribute("data-current", position === index)
    })
    this.hold()
    this.items.forEach((item, position) => {
      const state = position < index ? "done" : position === index ? "current" : "upcoming"
      if (item.dataset.state !== state) item.dataset.state = state
    })
    this.links.forEach((link, position) => {
      if (position === index) link.setAttribute("aria-current", "step")
      else link.removeAttribute("aria-current")
    })
    this.echo()
    if (previous === index) return

    const step = this.steps[index]
    const detail = { index, id: step.id }
    if (previous !== undefined) {
      const left = this.steps[previous]
      this.dispatch("left", {
        cancelable: false,
        target: left,
        detail: { index: previous, id: left.id },
      })
    }
    this.dispatch("shown", { cancelable: false, target: step, detail })
    if (previous === undefined) return

    if (step.id && location.hash !== `#${step.id}`)
      history.replaceState(history.state, "", `#${step.id}`)
    if (focus) step.focus()
    this.dispatch("change", { cancelable: false, detail })
  }

  skip() {
    const form = this.form
    for (const step of this.steps) {
      const selector = step.dataset.lcSkipIf
      if (!selector) continue
      const skipped = Boolean(form.querySelector(selector))
      if (step.disabled !== skipped) step.disabled = skipped
    }
    for (const part of this.element.querySelectorAll("[data-lc-skip-if]")) {
      if (this.steps.includes(part)) continue
      this.skipPart(part, Boolean(form.querySelector(part.dataset.lcSkipIf)))
    }
    const items = this.items
    let number = 0
    items.forEach((item, position) => {
      const skipped = this.steps[position]?.disabled ?? false
      if (item.hidden !== skipped) item.hidden = skipped
      if (skipped) return
      number++
      const marker = item.querySelector('[data-slot="stepper-number"]')
      if (marker && marker.textContent !== String(number)) marker.textContent = number
    })
  }

  skipPart(part, skipped) {
    if (part.hidden !== skipped) part.hidden = skipped
    if (part instanceof HTMLFieldSetElement) {
      if (part.disabled !== skipped) part.disabled = skipped
      return
    }
    if (skipped) {
      if (this.disabledBy.has(part)) return
      const fields = [...part.querySelectorAll("input, select, textarea, button")].filter(
        (field) => !field.disabled,
      )
      for (const field of fields) field.disabled = true
      this.disabledBy.set(part, fields)
    } else {
      for (const field of this.disabledBy.get(part) ?? []) field.disabled = false
      this.disabledBy.delete(part)
    }
  }

  ready(index) {
    const selector = this.steps[index].dataset.lcReadyIf
    return !selector || Boolean(this.form.querySelector(selector))
  }

  hold() {
    this.steps.forEach((step, index) => {
      const next = step.querySelector('[data-slot="form-steps-next"]')
      if (next && next.disabled !== !this.ready(index)) next.disabled = !this.ready(index)
    })
  }

  nearest(index, direction) {
    for (; index >= 0 && index < this.steps.length; index += direction)
      if (!this.steps[index].disabled) return index
    return -1
  }

  echo() {
    const form = this.element.closest("form")
    if (!form) return
    for (const output of this.element.querySelectorAll("[data-lc-echo]")) {
      const answer = describe(form.elements.namedItem(output.dataset.lcEcho))
      const text = answer
        ? (output.dataset.lcEchoFilled ?? answer)
        : (output.dataset.lcEchoBlank ?? "")
      if (output.textContent !== text) output.textContent = text
    }
  }

  start() {
    const invalid = this.firstInvalidStep()
    if (invalid >= 0) return invalid
    const last = this.steps.length - 1
    if (this.current >= 0) return this.nearestShown(Math.min(this.current, last))
    const target = this.indexFor(location.hash)
    if (target < 0) return this.nearestShown(0)
    for (let index = 0; index < target; index++) if (this.firstInvalidField(index)) return index
    return this.nearestShown(target)
  }

  nearestShown(index) {
    const next = this.nearest(index, 1)
    return next >= 0 ? next : Math.max(0, this.nearest(index, -1))
  }

  firstInvalidStep() {
    return this.steps.findIndex(
      (step) => !step.disabled && step.querySelector('[aria-invalid="true"]'),
    )
  }

  firstInvalidField(index) {
    return [...this.steps[index].elements].find(
      (field) => field.willValidate && !field.validity.valid,
    )
  }

  indexFor(hash) {
    if (!hash || hash.length < 2) return -1
    const element = document.getElementById(decodeURIComponent(hash.slice(1)))
    return element ? this.steps.findIndex((step) => step.contains(element)) : -1
  }

  get items() {
    return [
      ...(this.part("stepper")?.querySelectorAll(':scope > [data-slot="stepper-step"]') ?? []),
    ]
  }

  get links() {
    return this.items.map((item) => item.querySelector('[data-slot="stepper-link"]'))
  }
}

function describe(field) {
  if (!field) return ""
  const fields = (field instanceof RadioNodeList ? [...field] : [field]).filter(
    (each) => !each.disabled,
  )
  const choices = fields.filter((each) => each.type === "checkbox" || each.type === "radio")
  const given = choices.length
    ? choices.filter((each) => each.checked)
    : fields.every((each) => each.type === "hidden")
      ? fields
      : fields.slice(0, 1)
  const answers = given.flatMap(answer).filter(Boolean)
  return answers.length ? list(answers) : ""
}

function answer(field) {
  if (field.type === "checkbox" || field.type === "radio") return [labelOf(field)]
  if (field instanceof HTMLSelectElement)
    return [...field.selectedOptions].filter((option) => option.value).map((option) => option.text)
  if (field.type === "file") return [...field.files].map((file) => file.name)
  if (field.type === "hidden") return [field.dataset.lcLabel ?? field.value]
  return [field.value.trim()]
}

function labelOf(field) {
  if (field.dataset.label) return field.dataset.label
  const labelledBy = field.getAttribute("aria-labelledby")?.split(/\s+/)[0]
  const label = (labelledBy && document.getElementById(labelledBy)) || field.labels?.[0]
  return label?.textContent.trim() || field.value
}

function list(answers) {
  if (answers.length === 1) return answers[0]
  return new Intl.ListFormat(document.documentElement.lang || undefined).format(answers)
}
