import { LcController } from "../helpers/controller.js"
import { holdScroll, registerDismissable } from "../helpers/dismiss_stack.js"
import { dispatchChange, takeDrafts } from "../helpers/hidden_value.js"
import { matches, showMatches } from "../helpers/listbox.js"
import { keepThroughMorph } from "../helpers/morph.js"
import { anchorsWork, place } from "../helpers/place.js"
import { announceRequestFailure, fetchHtml } from "../helpers/request_failure.js"
import { afterExit, hidePopover, isPopoverOpen, showPopover } from "../helpers/top_layer.js"

const OPTION = '[role="option"]'
const PAUSE = 200
const KIT_DATA = new Set(["slot", "value", "highlighted", "lcComboboxKeywords"])

export default class extends LcController {
  static attrs = {
    src: String,
    param: { type: String, default: "q" },
    freeText: Boolean,
    multiple: Boolean,
    empty: String,
    errorText: String,
    one: String,
    other: String,
  }

  static on = {
    focusout: { "": "leave" },
    input: { input: "input" },
    compositionend: { input: "input" },
    keydown: { input: "keydown" },
    click: { input: "show", "combobox-listbox": "choose", "combobox-chip-remove": "remove" },
    mousedown: { "combobox-panel": "hold" },
  }

  setup() {
    this.enhance()
    this.chosenLabel = this.multiple ? "" : this.textField.value
    this.chosenValue = this.part("combobox-value")?.value ?? ""
    this.releaseDrafts = takeDrafts(this.element, (_root, entries) => this.restore(entries))
  }

  teardown() {
    this.releaseDrafts()
    clearTimeout(this.timeout)
    this.request?.abort()
    this.close({ immediate: true })
  }

  pageLeaving() {
    this.close({ immediate: true })
  }

  get textField() {
    return this.part("input")
  }

  get fieldBox() {
    return this.part("combobox-field")
  }

  get panel() {
    return this.part("combobox-panel")
  }

  get listbox() {
    return this.part("combobox-listbox")
  }

  get results() {
    return this.part("combobox-results")
  }

  enhance() {
    const fallback = this.part("combobox-fallback")
    if (fallback) {
      const select = fallback.querySelector("select")
      select.disabled = true
      fallback.hidden = true
      this.fieldBox.hidden = false
      this.keepAttributes(select, ["disabled"])
      this.keepAttributes([fallback, this.fieldBox], ["hidden"])
    }
    if (this.textField.hasAttribute("name")) {
      this.textField.removeAttribute("name")
      this.keepAttributes(this.textField, ["name"])
    }
    const hidden = this.hiddenInputs()
    for (const input of hidden) input.disabled = false
    this.keepAttributes(hidden, ["disabled"])
    this.keepAttributes(this.textField, ["aria-expanded", "aria-activedescendant"])
  }

  hiddenInputs() {
    if (!this.multiple) return [this.part("combobox-value")].filter(Boolean)
    const chips = this.part("combobox-chips")
    return chips ? [...chips.querySelectorAll("input[type=hidden]")] : []
  }

  get options() {
    return [...this.listbox.querySelectorAll(OPTION)]
  }

  get shownOptions() {
    return this.options.filter(
      (option) => !option.hidden && option.getAttribute("aria-disabled") !== "true",
    )
  }

  get query() {
    return this.textField.value.normalize("NFKC").trim()
  }

  get filterText() {
    return this.typed ? this.query : ""
  }

  get isOpen() {
    return Boolean(this.release) && isPopoverOpen(this.panel)
  }

  input(event) {
    if (event?.isComposing) return
    this.typed = true
    if (!this.multiple) {
      if (this.freeText) this.setValue(this.textField.value.trim(), null)
      else if (!this.query) this.setValue("", "")
    }
    this.mark(null)
    if (this.src) this.queue()
    else this.filter({ open: Boolean(this.query) })
  }

  show() {
    if (this.isOpen) return
    if (this.src && !this.loadedQuery) return
    if (!this.src) this.filter()
    else this.refresh()
  }

  keydown(event) {
    if (event.isComposing || event.keyCode === 229) return
    const options = this.shownOptions
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        if (event.ctrlKey || event.metaKey) return
        event.preventDefault()
        const down = event.key === "ArrowDown"
        if (!this.isOpen) {
          this.show()
          if (event.altKey) return
          if (!this.isOpen) return
          return this.mark(this.chosenOption(options) ?? (down ? options[0] : options.at(-1)))
        }
        if (event.altKey) return down ? null : this.close()
        const index = options.indexOf(this.active)
        if (index < 0) return this.mark(down ? options[0] : options.at(-1))
        return this.mark(
          options[Math.max(0, Math.min(options.length - 1, index + (down ? 1 : -1)))],
        )
      }
      case "Home":
      case "End":
        if (!this.isOpen || !this.active) return
        event.preventDefault()
        return this.mark(event.key === "Home" ? options[0] : options.at(-1))
      case "Enter":
        if (!this.isOpen || !this.active) return
        event.preventDefault()
        return this.pick(this.active)
      case "Escape":
        if (this.isOpen) {
          event.preventDefault()
          return this.close()
        }
        if (!this.textField.value) return
        event.preventDefault()
        this.textField.value = ""
        return this.input()
      case "Tab":
        return this.close()
      case "Backspace":
        if (this.multiple && !this.textField.value) this.removeChip(this.chips().at(-1))
        return
    }
  }

  chosenOption(options) {
    return this.multiple
      ? null
      : options.find((option) => option.dataset.value === this.chosenValue && this.chosenValue)
  }

  hold(event) {
    event.preventDefault()
  }

  choose(event) {
    const option = event.target.closest(OPTION)
    if (!option || option.getAttribute("aria-disabled") === "true") return
    this.pick(option)
  }

  leave(event) {
    if (event.relatedTarget && this.element.contains(event.relatedTarget)) return
    this.close()
    this.typed = false
    if (this.multiple) {
      this.textField.value = ""
    } else if (!this.freeText && this.query && this.textField.value !== this.chosenLabel) {
      this.textField.value = this.chosenLabel
    }
  }

  pick(option) {
    const value = option.dataset.value ?? ""
    const label = this.labelOf(option)
    if (this.multiple) {
      const chip = this.chips().find((chip) => chip.dataset.value === value)
      if (chip) this.removeChip(chip, option)
      else this.addChip(label, value, option)
      this.textField.value = ""
      this.mark(option)
      if (this.src) return
      this.filter()
      return this.mark(option.hidden ? null : option)
    }
    this.textField.value = label
    this.typed = false
    this.setValue(value, label, option)
    this.close()
  }

  labelOf(option) {
    return (
      option.querySelector("[data-slot=combobox-option-label]")?.textContent ?? option.textContent
    ).trim()
  }

  setValue(value, label, option = null) {
    if (label !== null) this.chosenLabel = label
    if (value === this.chosenValue) return
    this.chosenValue = value
    const field = this.part("combobox-value")
    if (field) {
      field.value = value
      field.dataset.lcLabel = label ?? value
    }
    this.markChosen()
    this.changed({ value, label }, option)
  }

  changed(detail, option = null) {
    dispatchChange(this.element)
    const data = {}
    for (const [key, value] of Object.entries(option?.dataset ?? {}))
      if (!KIT_DATA.has(key)) data[key] = value
    this.dispatch("change", { cancelable: false, detail: { ...detail, option, data } })
  }

  restore(entries) {
    if (!this.multiple) {
      const [value, label] = entries[0] ?? ["", ""]
      this.textField.value = label
      this.typed = false
      this.chosenValue = null
      return this.setValue(value, label)
    }
    const list = this.part("combobox-chips")
    if (!list) return
    for (const chip of this.chips()) chip.remove()
    list.append(...entries.map(([value, label]) => this.chip(label, value)))
    this.markChosen()
    this.changed({ values: this.chips().map((chip) => chip.dataset.value) })
  }

  markChosen() {
    const values = this.multiple
      ? this.chips().map((chip) => chip.dataset.value)
      : [this.chosenValue]
    for (const option of this.options) {
      const selected = String(values.includes(option.dataset.value) && option.dataset.value !== "")
      if (option.getAttribute("aria-selected") !== selected)
        option.setAttribute("aria-selected", selected)
    }
  }

  chips() {
    return this.parts("combobox-chip")
  }

  addChip(label, value, option = null) {
    this.part("combobox-chips").append(this.chip(label, value))
    this.markChosen()
    this.changed({ values: this.chips().map((chip) => chip.dataset.value) }, option)
  }

  chip(label, value) {
    const chip = this.part("combobox-chip-template").content.firstElementChild.cloneNode(true)
    chip.dataset.value = value
    chip.querySelector("[data-slot=combobox-chip-label]").textContent = label
    const remove = chip.querySelector("[data-slot=combobox-chip-remove]")
    remove.setAttribute("aria-label", remove.getAttribute("aria-label").replace("%{label}", label))
    const input = chip.querySelector("input")
    input.value = value
    input.dataset.lcLabel = label
    input.disabled = false
    return chip
  }

  remove(event) {
    this.removeChip(event.target.closest("[data-slot=combobox-chip]"))
    this.textField.focus()
  }

  removeChip(chip, option = null) {
    if (!chip) return
    chip.remove()
    this.markChosen()
    this.changed({ values: this.chips().map((chip) => chip.dataset.value) }, option)
  }

  filter({ open = true } = {}) {
    const query = this.filterText
    for (const option of this.options) {
      const shown = matches(
        `${option.dataset.lcComboboxKeywords ?? ""} ${this.labelOf(option)}`,
        query,
      )
      if (option.hidden === shown) option.hidden = !shown
    }
    this.refresh({ searching: Boolean(query), open })
  }

  queue() {
    clearTimeout(this.timeout)
    const query = this.query
    if (!query) {
      this.request?.abort()
      this.request = null
      this.results.replaceChildren()
      this.requested = null
      this.loadedQuery = null
      this.error = false
      this.busy(false)
      this.close()
      return
    }
    this.timeout = setTimeout(() => this.load(query), PAUSE)
  }

  load(query) {
    const url = new URL(this.src, location.href)
    url.searchParams.set(this.param, query)
    this.requested = query
    this.error = false
    this.busy(true)
    this.request?.abort()
    const request = new AbortController()
    this.request = request
    const { id } = this.results
    fetchHtml(url, { signal: request.signal, headers: { "Turbo-Frame": id } })
      .then((html) => {
        if (this.request !== request) return
        const template = document.createElement("template")
        template.innerHTML = html
        const answer = template.content.getElementById(id)
        if (!answer) return this.fail({ kind: "server", url })
        this.results.replaceChildren(...answer.childNodes)
        this.arrived()
      })
      .catch((error) => {
        if (error.name === "AbortError" || this.request !== request) return
        this.fail({
          kind: error.status ? "server" : "network",
          status: error.status,
          url,
          attempts: error.attempts,
        })
      })
  }

  arrived() {
    this.loadedQuery = this.requested
    this.busy(false)
    this.identify()
    this.markChosen()
    this.refresh({ searching: true })
  }

  fail({ kind, status = null, url, attempts = 1 }) {
    announceRequestFailure(this.element, { kind, status, url: url.href, attempts })
    this.loadedQuery = this.requested
    this.error = true
    this.results.replaceChildren()
    this.busy(false)
    this.refresh({ searching: true })
  }

  busy(pending) {
    this.pending = pending
    if (pending) {
      this.listbox.setAttribute("aria-busy", "true")
      this.element.dataset.busy = ""
    } else {
      this.listbox.removeAttribute("aria-busy")
      delete this.element.dataset.busy
    }
  }

  identify() {
    const prefix = `${this.listbox.id}-option`
    this.options.forEach((option, index) => {
      if (!option.id) option.id = `${prefix}-${index}`
    })
  }

  refresh({ searching = Boolean(this.filterText), open = true } = {}) {
    const count = this.shownOptions.length
    const none = showMatches(
      { status: this.part("combobox-status"), empty: this.part("combobox-empty") },
      {
        count,
        searching: !this.pending && (this.error || searching),
        one: this.one,
        other: this.other,
        note: this.error ? this.errorText : this.empty.replace("%{query}", this.query),
      },
    )
    if (this.active && !this.shownOptions.includes(this.active)) this.mark(null)
    if (open && (count > 0 || none) && document.activeElement === this.textField) this.open()
    else if (!open || (count === 0 && !none)) this.close()
  }

  mark(option) {
    if (this.active === option) return
    this.active?.removeAttribute("data-highlighted")
    this.active = option ?? null
    if (!option) return this.textField.removeAttribute("aria-activedescendant")
    this.identify()
    option.setAttribute("data-highlighted", "")
    this.textField.setAttribute("aria-activedescendant", option.id)
    if (!this.opening) this.reveal(option)
  }

  reveal(option) {
    const panel = this.panel
    const top = option.offsetTop
    const bottom = top + option.offsetHeight
    const { scrollTop, clientHeight } = panel
    if (top < scrollTop) panel.scrollTop = top
    else if (bottom > scrollTop + clientHeight) panel.scrollTop = bottom - clientHeight
  }

  open() {
    if (this.isOpen) return
    const width = this.fieldBox.offsetWidth
    const panel = this.panel
    panel.style.setProperty("--_lc-combobox-width", `${width}px`)
    showPopover(panel)
    this.opening = true
    const laidOut = new ResizeObserver(() => {
      laidOut.disconnect()
      this.opening = false
      if (this.active) this.reveal(this.active)
    })
    laidOut.observe(panel)
    const releases = [
      () => {
        laidOut.disconnect()
        this.opening = false
      },
      place(panel, this.fieldBox),
      anchorsWork() ? () => {} : holdScroll(),
      keepThroughMorph(panel, ["style", "data-placed", "data-closing"]),
      registerDismissable({
        element: this.element,
        close: () => this.close(),
        leave: () => this.close({ immediate: true }),
      }),
    ]
    this.release = () => {
      this.release = null
      for (const release of releases) release()
    }
    this.textField.setAttribute("aria-expanded", "true")
  }

  close({ immediate = false } = {}) {
    if (!this.release) return
    const panel = this.panel
    this.release()
    this.mark(null)
    if (immediate) hidePopover(panel)
    else afterExit(panel, () => hidePopover(panel))
    this.textField.setAttribute("aria-expanded", "false")
  }
}
