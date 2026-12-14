import { composing } from "lostcoords/ui/helpers/composing"
import { LcController } from "lostcoords/ui/helpers/controller"
import { holdScroll, registerDismissable } from "lostcoords/ui/helpers/dismiss_stack"
import { onFormReset } from "lostcoords/ui/helpers/form_reset"
import { dispatchChange, initialOf, takeDrafts } from "lostcoords/ui/helpers/hidden_value"
import { host } from "lostcoords/ui/helpers/host"
import { matches, showMatches } from "lostcoords/ui/helpers/listbox"
import { anchorsWork, place } from "lostcoords/ui/helpers/place"
import { announceRequestFailure, fetchHtml } from "lostcoords/ui/helpers/request_failure"
import { afterExit, hidePopover, isPopoverOpen, showPopover } from "lostcoords/ui/helpers/top_layer"

const OPTION = '[role="option"]'
// The server answers each query, so the field waits for a pause in typing.
const PAUSE = 200
// The option's data-* attributes the kit writes, which an lc-combobox:change's data leaves out.
const KIT_DATA = new Set(["slot", "value", "highlighted", "lcComboboxKeywords"])

// The ARIA combobox: a text field that keeps focus while a listbox popup suggests options. The
// arrows, Home and End move aria-activedescendant through the options, Enter chooses the one
// marked, Escape closes the popup and then clears the field, and Tab moves on without choosing.
// Typing filters the rendered options (choices:), or asks the server for src: with the text in
// param: and puts the answer in the listbox's results (a newer query cancels the one in flight;
// the request names the results' id in Turbo-Frame, and the answer wraps its options in an element
// with that id). The chosen value
// goes into a hidden input; the field shows its label. Each change dispatches lc-combobox:change
// with { value, label } (multiple: { values }) and input and change events from the hidden input,
// which unsaved changes counts and a form's draft brings back (helpers/hidden_value). A change a
// person made by choosing an option also carries the option and its own data-* attributes as data,
// so a choice can fill other fields without asking the server again; any other change carries
// option: null and data: {}.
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
    // The label the chosen value shows, which the field returns to when the person leaves it.
    this.chosenLabel = this.multiple ? "" : this.textField.value
    this.chosenValue = this.part("combobox-value")?.value ?? ""
    // Writing a hidden input changes its default too. Keep the server's choices before a
    // draft replaces them, including labels that may never appear in a remote search.
    const [initial = ""] = initialOf(this.element) ?? [this.chosenValue]
    const defaults = this.multiple
      ? this.hiddenInputs().map((input) => [input.value, input.dataset.lcLabel])
      : [[initial, this.textField.defaultValue]]
    onFormReset(
      this,
      () => this.textField,
      () => {
        this.restore(defaults, { silent: true })
        if (this.src) this.clearResults()
        else this.filter({ open: false })
      },
    )
    this.releaseDrafts = takeDrafts(this.element, (_root, entries) => this.restore(entries))
  }

  teardown() {
    this.releaseDrafts()
    this.close({ immediate: true })
  }

  // The page is going to the cache: closed, so a restored page never shows the popup open.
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

  // Without JavaScript, choices: are a native select and src: a text field that sends its text.
  // Here the field takes over: the select is disabled and hidden, and the hidden inputs carry
  // the value. A refresh morphs against the server's HTML, so the swap is kept through it.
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

  // What the options are filtered by: nothing while the field shows the chosen label, so opening
  // it lists every option.
  get filterText() {
    return this.typed ? this.query : ""
  }

  get isOpen() {
    return Boolean(this.release) && isPopoverOpen(this.panel)
  }

  // Chrome's last input event of a composition still reports isComposing, so the field also
  // sends compositionend here.
  input(event) {
    if (event?.isComposing) return
    this.typed = true
    if (!this.multiple) {
      if (this.freeText) this.setValue(this.textField.value.trim(), null)
      else if (!this.query) this.setValue("", "")
    }
    this.mark(null)
    // Emptied, the field closes its list; a click or ArrowDown opens it on every option.
    if (this.src) this.queue()
    else this.filter({ open: Boolean(this.query) })
  }

  // A click in the field shows the options it has: all of them for choices:.
  show() {
    if (this.isOpen) return
    if (this.src && !this.loadedQuery) return
    if (!this.src) this.filter()
    else this.refresh()
  }

  keydown(event) {
    if (composing(event)) return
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
          const options = this.shownOptions
          return this.mark(this.chosenOption(options) ?? (down ? options[0] : options.at(-1)))
        }
        if (event.altKey) return down ? null : this.close()
        const options = this.shownOptions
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
        return this.mark(event.key === "Home" ? this.shownOptions[0] : this.shownOptions.at(-1))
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

  // The option that is the value, so the arrows start from it.
  chosenOption(options) {
    return this.multiple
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
    this.writeValue(value, label)
    this.changed({ value, label }, option)
  }

  writeValue(value, label) {
    this.chosenValue = value
    const field = this.part("combobox-value")
    if (field) {
      field.value = value
      field.dataset.lcLabel = label ?? value
    }
    this.markChosen()
  }

  changed(detail, option = null) {
    dispatchChange(this.element)
    const data = {}
    for (const [key, value] of Object.entries(option?.dataset ?? {}))
      if (!KIT_DATA.has(key)) data[key] = value
    this.dispatch("change", { cancelable: false, detail: { ...detail, option, data } })
  }

  // Drafts and resets both restore [[value, label], …]. Only a draft announces a change.
  restore(entries, { silent = false } = {}) {
    this.typed = false
    if (!this.multiple) {
      const [value, label] = entries[0] ?? ["", ""]
      this.textField.value = label
      this.chosenLabel = label
      // Firefox and Safari may already have restored the hidden value without its label.
      this.writeValue(value, label)
      if (!silent) this.changed({ value, label })
      return
    }
    this.textField.value = ""
    const list = this.part("combobox-chips")
    if (!list) return
    list.replaceChildren(...entries.map(([value, label]) => this.chip(label, value)))
    this.markChosen()
    if (!silent) this.changed({ values: this.chips().map((chip) => chip.dataset.value) })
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

  // A chip's button removes it; focus goes to the field.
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

  clearResults() {
    // Retire the previous choices immediately. Only the next request waits for typing to stop.
    this.results.replaceChildren()
    this.loadedQuery = null
    this.error = false
    this.refresh({ searching: false, open: false })
  }

  queue() {
    const query = this.query
    this.clearResults()
    if (!query) return
    this.busy(true)
    this.timeout = setTimeout(() => this.load(query), PAUSE)
  }

  // The options for the text, asked of the server in place of a frame: the request names the
  // results' id, as a frame's would, and the answer wraps its options in an element with it.
  load(query) {
    const url = new URL(this.src, location.href)
    url.searchParams.set(this.param, query)
    this.requested = query
    const request = new AbortController()
    this.request = request
    const { id } = this.results
    fetchHtml(url, { signal: request.signal, headers: { "Turbo-Frame": id } })
      .then((html) => {
        if (this.request !== request) return
        const template = document.createElement("template")
        template.innerHTML = html
        const answer = template.content.getElementById(id)
        // An answer without the results' id is not this request's.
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

  // A failed load shows no stale options under the new text: the popup says so.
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

  // aria-activedescendant needs ids; the server's options needn't carry them.
  identify() {
    const prefix = `${this.listbox.id}-option`
    this.options.forEach((option, index) => {
      if (!option.id) option.id = `${prefix}-${index}`
    })
  }

  // The popup opens for options to show or a note to read, and only while the field has focus.
  // The status says how many match, or the note.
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

  // The marked option: the input's aria-activedescendant, drawn with data-highlighted.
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

  // Scrolls the panel just enough to show option: every read before the write.
  reveal(option) {
    const panel = this.panel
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
      place(panel, this.fieldBox, { reach: true }),
      anchorsWork() ? () => {} : holdScroll(),
      host.keep(panel, ["style", "data-placed", "data-closing"]),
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
    // A request can outlive focus even before its popup has opened.
    if (this.pending) {
      clearTimeout(this.timeout)
      this.request?.abort()
      this.request = null
      this.busy(false)
    }
    if (!this.release) return
    const panel = this.panel
    this.release()
    this.mark(null)
    if (immediate) hidePopover(panel)
    else afterExit(panel, () => hidePopover(panel))
    this.textField.setAttribute("aria-expanded", "false")
  }
}
