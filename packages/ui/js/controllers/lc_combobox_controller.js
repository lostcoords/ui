import { Controller } from "@hotwired/stimulus"
import { holdScroll, registerDismissable } from "lostcoords/ui/helpers/dismiss_stack"
import { dispatchChange, takeDrafts } from "lostcoords/ui/helpers/hidden_value"
import { matches, showMatches } from "lostcoords/ui/helpers/listbox"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"
import { anchorsWork, place } from "lostcoords/ui/helpers/place"
import { afterExit, hidePopover, isPopoverOpen, showPopover } from "lostcoords/ui/helpers/top_layer"

const OPTION = '[role="option"]'
// The server answers each query, so the field waits for a pause in typing.
const PAUSE = 200
// The option's data-* attributes the kit writes, which an lc-combobox:change's data leaves out.
const KIT_DATA = new Set(["slot", "value", "highlighted", "lcComboboxKeywords"])

// The ARIA combobox: a text field that keeps focus while a listbox popup suggests options. The
// arrows, Home and End move aria-activedescendant through the options, Enter chooses the one
// marked, Escape closes the popup and then clears the field, and Tab moves on without choosing.
// Typing filters the rendered options (choices:), or loads the src: page into the Turbo frame in
// the listbox with the text in param: (a newer query cancels the one in flight). The chosen value
// goes into a hidden input; the field shows its label. Each change dispatches lc-combobox:change
// with { value, label } (multiple: { values }) and input and change events from the hidden input,
// which unsaved changes counts and a form's draft brings back (helpers/hidden_value). A change a
// person made by choosing an option also carries the option and its own data-* attributes as data,
// so a choice can fill other fields without asking the server again; any other change carries
// option: null and data: {}.
export default class extends Controller {
  static targets = [
    "input",
    "field",
    "fallback",
    "value",
    "chips",
    "chip",
    "panel",
    "listbox",
    "results",
    "empty",
    "status",
  ]
  static values = {
    src: String,
    param: { type: String, default: "q" },
    freeText: Boolean,
    multiple: Boolean,
    empty: String,
    error: String,
    one: String,
    other: String,
  }

  connect() {
    this.enhance()
    // The label the chosen value shows, which the field returns to when the person leaves it.
    this.chosenLabel = this.multipleValue ? "" : this.inputTarget.value
    this.chosenValue = this.hasValueTarget ? this.valueTarget.value : ""
    this.releaseDrafts = takeDrafts(this.element, (_root, entries) => this.restore(entries))
  }

  disconnect() {
    this.releaseDrafts()
    clearTimeout(this.timeout)
    this.close({ immediate: true })
    for (const release of this.kept ?? []) release()
  }

  // Without JavaScript, choices: are a native select and src: a text field that sends its text.
  // Here the field takes over: the select is disabled and hidden, and the hidden inputs carry
  // the value. A refresh morphs against the server's HTML, so the swap is kept through it.
  enhance() {
    const kept = []
    if (this.hasFallbackTarget) {
      const select = this.fallbackTarget.querySelector("select")
      select.disabled = true
      this.fallbackTarget.hidden = true
      this.fieldTarget.hidden = false
      kept.push(
        keepThroughMorph(select, ["disabled"]),
        keepThroughMorph(this.fallbackTarget, ["hidden"]),
        keepThroughMorph(this.fieldTarget, ["hidden"]),
      )
    }
    if (this.inputTarget.hasAttribute("name")) {
      this.inputTarget.removeAttribute("name")
      kept.push(keepThroughMorph(this.inputTarget, ["name"]))
    }
    for (const input of this.hiddenInputs()) input.disabled = false
    for (const input of this.hiddenInputs()) kept.push(keepThroughMorph(input, ["disabled"]))
    kept.push(keepThroughMorph(this.inputTarget, ["aria-expanded", "aria-activedescendant"]))
    this.kept = kept
  }

  hiddenInputs() {
    if (!this.multipleValue) return this.hasValueTarget ? [this.valueTarget] : []
    return this.hasChipsTarget ? [...this.chipsTarget.querySelectorAll("input[type=hidden]")] : []
  }

  get options() {
    return [...this.listboxTarget.querySelectorAll(OPTION)]
  }

  get shownOptions() {
    return this.options.filter(
      (option) => !option.hidden && option.getAttribute("aria-disabled") !== "true",
    )
  }

  get query() {
    return this.inputTarget.value.normalize("NFKC").trim()
  }

  // What the options are filtered by: nothing while the field shows the chosen label, so opening
  // it lists every option.
  get filterText() {
    return this.typed ? this.query : ""
  }

  get isOpen() {
    return Boolean(this.release) && isPopoverOpen(this.panelTarget)
  }

  // Chrome's last input event of a composition still reports isComposing, so the field also
  // sends compositionend here.
  input(event) {
    if (event?.isComposing) return
    this.typed = true
    if (!this.multipleValue) {
      if (this.freeTextValue) this.setValue(this.inputTarget.value.trim(), null)
      else if (!this.query) this.setValue("", "")
    }
    this.mark(null)
    // Emptied, the field closes its list; a click or ArrowDown opens it on every option.
    if (this.srcValue) this.queue()
    else this.filter({ open: Boolean(this.query) })
  }

  // A click in the field shows the options it has: all of them for choices:.
  show() {
    if (this.isOpen) return
    if (this.srcValue && !this.loadedQuery) return
    if (!this.srcValue) this.filter()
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
        // Open, the dismiss stack closes the popup first; inside a dialog it clears the field too.
        if (this.isOpen) {
          event.preventDefault()
          return this.close()
        }
        if (!this.inputTarget.value) return
        event.preventDefault()
        this.inputTarget.value = ""
        return this.input()
      case "Tab":
        return this.close()
      case "Backspace":
        if (this.multipleValue && !this.inputTarget.value) this.removeChip(this.chips().at(-1))
        return
    }
  }

  // The option that is the value, so the arrows start from it.
  chosenOption(options) {
    return this.multipleValue
      ? null
      : options.find((option) => option.dataset.value === this.chosenValue && this.chosenValue)
  }

  // A press in the popup keeps focus in the field.
  hold(event) {
    event.preventDefault()
  }

  choose(event) {
    const option = event.target.closest(OPTION)
    if (!option || option.getAttribute("aria-disabled") === "true") return
    this.pick(option)
  }

  // Focus that moves outside closes the popup. The field shows the chosen label again, unless it
  // keeps free text or the person emptied it.
  leave(event) {
    if (event.relatedTarget && this.element.contains(event.relatedTarget)) return
    this.close()
    this.typed = false
    if (this.multipleValue) {
      this.inputTarget.value = ""
    } else if (!this.freeTextValue && this.query && this.inputTarget.value !== this.chosenLabel) {
      this.inputTarget.value = this.chosenLabel
    }
  }

  // Before Turbo caches the page: closed, so a restored page never shows the popup open.
  reset() {
    this.close({ immediate: true })
  }

  pick(option) {
    const value = option.dataset.value ?? ""
    const label = this.labelOf(option)
    if (this.multipleValue) {
      const chip = this.chips().find((chip) => chip.dataset.value === value)
      if (chip) this.removeChip(chip, option)
      else this.addChip(label, value, option)
      this.inputTarget.value = ""
      this.mark(option)
      if (this.srcValue) return
      this.filter()
      return this.mark(option.hidden ? null : option)
    }
    this.inputTarget.value = label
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
    if (this.hasValueTarget) {
      this.valueTarget.value = value
      this.valueTarget.dataset.lcLabel = label ?? value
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

  // A draft's [[value, label], …], put back as the person left them.
  restore(entries) {
    if (!this.multipleValue) {
      const [value, label] = entries[0] ?? ["", ""]
      this.inputTarget.value = label
      this.typed = false
      // Firefox and Safari put a reloaded page's hidden value back themselves, without its label.
      this.chosenValue = null
      return this.setValue(value, label)
    }
    if (!this.hasChipsTarget) return
    for (const chip of this.chips()) chip.remove()
    this.chipsTarget.append(...entries.map(([value, label]) => this.chip(label, value)))
    this.markChosen()
    this.changed({ values: this.chips().map((chip) => chip.dataset.value) })
  }

  markChosen() {
    const values = this.multipleValue
      ? this.chips().map((chip) => chip.dataset.value)
      : [this.chosenValue]
    for (const option of this.options) {
      const selected = String(values.includes(option.dataset.value) && option.dataset.value !== "")
      if (option.getAttribute("aria-selected") !== selected)
        option.setAttribute("aria-selected", selected)
    }
  }

  chips() {
    return this.hasChipsTarget
      ? [...this.chipsTarget.querySelectorAll("[data-slot=combobox-chip]")]
      : []
  }

  addChip(label, value, option = null) {
    this.chipsTarget.append(this.chip(label, value))
    this.markChosen()
    this.changed({ values: this.chips().map((chip) => chip.dataset.value) }, option)
  }

  chip(label, value) {
    const chip = this.chipTarget.content.firstElementChild.cloneNode(true)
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

  // A chip's button removes it; focus goes to the field.
  remove(event) {
    this.removeChip(event.target.closest("[data-slot=combobox-chip]"))
    this.inputTarget.focus()
  }

  removeChip(chip, option = null) {
    if (!chip) return
    chip.remove()
    this.markChosen()
    this.changed({ values: this.chips().map((chip) => chip.dataset.value) }, option)
  }

  // Shows the rendered options that match the text: all of them for no text.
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
      // No text, no request: the one in flight is cancelled and the options go.
      this.resultsTarget.removeAttribute("src")
      this.resultsTarget.replaceChildren()
      this.requested = null
      this.loadedQuery = null
      this.error = false
      this.busy(false)
      this.close()
      return
    }
    this.timeout = setTimeout(() => this.load(query), PAUSE)
  }

  // Turbo cancels the frame's request in flight when its src changes.
  load(query) {
    const url = new URL(this.srcValue, location.href)
    url.searchParams.set(this.paramValue, query)
    this.requested = query
    this.error = false
    this.busy(true)
    this.resultsTarget.src = url.href
  }

  // A response that isn't a success is an error, and renders nothing.
  response(event) {
    if (event.detail.fetchResponse.succeeded) return
    event.preventDefault()
    this.fail()
  }

  requestFailed() {
    this.fail()
  }

  // A response without the frame renders nothing, and Turbo leaves the page alone.
  missing(event) {
    event.preventDefault()
    this.fail()
  }

  arrived() {
    this.loadedQuery = this.requested
    this.busy(false)
    this.identify()
    this.markChosen()
    this.refresh({ searching: true })
  }

  // The popup says a load failed, so the layout's request-failure toast stays away.
  keepToastAway(event) {
    event.preventDefault()
  }

  // A failed load shows no stale options under the new text: the popup says so.
  fail() {
    this.loadedQuery = this.requested
    this.error = true
    this.resultsTarget.replaceChildren()
    this.busy(false)
    this.refresh({ searching: true })
  }

  busy(pending) {
    this.pending = pending
    if (pending) {
      this.listboxTarget.setAttribute("aria-busy", "true")
      this.element.dataset.busy = ""
    } else {
      this.listboxTarget.removeAttribute("aria-busy")
      delete this.element.dataset.busy
    }
  }

  // aria-activedescendant needs ids; the server's options needn't carry them.
  identify() {
    const prefix = `${this.listboxTarget.id}-option`
    this.options.forEach((option, index) => {
      if (!option.id) option.id = `${prefix}-${index}`
    })
  }

  // The popup opens for options to show or a note to read, and only while the field has focus.
  // The status says how many match, or the note.
  refresh({ searching = Boolean(this.filterText), open = true } = {}) {
    const count = this.shownOptions.length
    const none = showMatches(
      { status: this.statusTarget, empty: this.emptyTarget },
      {
        count,
        searching: !this.pending && (this.error || searching),
        one: this.oneValue,
        other: this.otherValue,
        note: this.error ? this.errorValue : this.emptyValue.replace("%{query}", this.query),
      },
    )
    if (this.active && !this.shownOptions.includes(this.active)) this.mark(null)
    if (open && (count > 0 || none) && document.activeElement === this.inputTarget) this.open()
    else if (!open || (count === 0 && !none)) this.close()
  }

  // The marked option: the input's aria-activedescendant, drawn with data-highlighted.
  mark(option) {
    if (this.active === option) return
    this.active?.removeAttribute("data-highlighted")
    this.active = option ?? null
    if (!option) return this.inputTarget.removeAttribute("aria-activedescendant")
    this.identify()
    option.setAttribute("data-highlighted", "")
    this.inputTarget.setAttribute("aria-activedescendant", option.id)
    if (!this.opening) this.reveal(option)
  }

  // Scrolls the panel just enough to show option: every read before the write.
  reveal(option) {
    const panel = this.panelTarget
    const top = option.offsetTop
    const bottom = top + option.offsetHeight
    const { scrollTop, clientHeight } = panel
    if (top < scrollTop) panel.scrollTop = top
    else if (bottom > scrollTop + clientHeight) panel.scrollTop = bottom - clientHeight
  }

  // The panel is as wide as the field, read before anything is written. The option marked as it
  // opens is scrolled to once the panel is laid out, when a resize is first delivered, so opening
  // lays the page out once.
  open() {
    if (this.isOpen) return
    const width = this.fieldTarget.offsetWidth
    const panel = this.panelTarget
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
      place(panel, this.fieldTarget),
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
    this.inputTarget.setAttribute("aria-expanded", "true")
  }

  close({ immediate = false } = {}) {
    if (!this.release) return
    const panel = this.panelTarget
    this.release()
    this.mark(null)
    if (immediate) hidePopover(panel)
    else afterExit(panel, () => hidePopover(panel))
    this.inputTarget.setAttribute("aria-expanded", "false")
  }
}
