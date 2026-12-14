import { LcController } from "lostcoords/ui/helpers/controller"

// Row selection in an lc_table: one controller on the table's wrapper, never one per row. The
// selected rows are a set of their checkboxes' values, which every change writes back to the page:
// each checkbox's checked, data-lc-selected on its row, the header checkbox (checked, or mixed while
// some rows are), and the bar with its count, which a polite status reads out. A morph that renders
// the rows again, or a stream that adds or replaces one, keeps the selection by value; a row that
// goes takes its value with it. Shift-click sets the rows between the last one clicked and this one
// to its state, Escape clears. A choice by the person dispatches lc-table:change with { values,
// matching }.
//
// A table that knows how many rows match on every page (table.select_all matching:) offers, once
// every row shown is selected, to select them all: a toggle in the bar (aria-pressed) that turns
// on a hidden field for the server and makes the count "All 1,234 selected". Clearing any row, the
// header checkbox or the selection turns it off; a row that arrives meanwhile is selected too.
const ROWS = "td[data-slot=table-select] input[type=checkbox]"
const HEADER = "th[data-slot=table-select] input[type=checkbox]"

export default class extends LcController {
  static attrs = { one: String, other: String, all: String, matching: Number }
  static on = {
    change: { "": "change" },
    click: { "": "pick", "table-clear": "clear", "table-matching": "matchAll" },
    keydown: { "": "key" },
    focusout: { "": "leave" },
  }

  initialize() {
    this.selected = new Set()
    this.anchorValue = null
    this.matchingAll = false
    this.rows = []
    this.header = null
  }

  setup() {
    this.announced = this.selected.size
    this.scan()
    this.update()
    // Rows come and go in batches (the first render, a page of a list, a stream): one update
    // follows each batch. Filtering can change which rows are selectable without replacing any.
    this.rowWatch = new MutationObserver((records) => {
      if (records.some(rowsChanged)) this.schedule()
    })
    this.rowWatch.observe(this.element, {
      childList: true,
      subtree: true,
      attributeFilter: ["hidden", "disabled"],
    })
    // A morph or a frame render that reaches the table, from around it or inside it.
    this.listen(document, "lc:arrive", ({ detail: { target } }) => {
      if (target.contains(this.element) || this.element.contains(target)) this.schedule()
    })
  }

  teardown() {
    this.rowWatch.disconnect()
  }

  // The table's own checkboxes: a row rendered selected starts selected.
  scan() {
    const own = (box) => box.closest(`[data-controller~="${this.identifier}"]`) === this.element
    const known = new Set(this.rows)
    this.rows = [...this.element.querySelectorAll(ROWS)].filter(own)
    for (const box of this.rows) if (box.checked && !known.has(box)) this.selected.add(box.value)
    this.header = [...this.element.querySelectorAll(HEADER)].find(own) ?? null
  }

  // Escape clears. Shift+Space on a row extends like a shift-click: Firefox's click from the
  // keyboard says nothing of Shift.
  key(event) {
    this.extending = event.key === " " && event.shiftKey ? event.target : null
    if (event.key === "Escape") this.clear(event)
  }

  // Moving focus before Space comes up cancels the browser's keyboard click.
  leave() {
    this.extending = null
  }

  // The click lands before the change, with the box already toggled: a shift-click sets the range
  // here, and change() then updates once.
  pick(event) {
    const box = event.target
    const extend = event.shiftKey || (event.detail === 0 && this.extending === box)
    this.extending = null
    if (!extend || !this.rows.includes(box)) return

    const rows = this.selectable
    const anchor = rows.findIndex((row) => row.value === this.anchorValue)
    const [from, to] = [anchor, rows.indexOf(box)].sort((a, b) => a - b)
    if (from < 0) return
    for (const row of rows.slice(from, to + 1)) this.mark(row.value, box.checked)
  }

  change(event) {
    const box = event.target
    if (this.header && box === this.header) {
      for (const row of this.selectable) this.mark(row.value, box.checked)
      this.anchorValue = null
    } else if (this.rows.includes(box)) {
      this.mark(box.value, box.checked)
      this.anchorValue = box.value
    } else return
    if (!box.checked) this.matchingAll = false

    this.update()
    this.changed()
  }

  // Escape, or the bar's clear button. The bar hides, so focus in it, or the press on its button
  // (Safari doesn't focus a button it presses), moves to the header checkbox or the first row.
  clear(event) {
    if (this.selected.size === 0) return
    if (event.type === "keydown") event.preventDefault()

    const focused =
      event.type === "click" || this.part("table-bar")?.contains(document.activeElement)
    this.selected.clear()
    this.anchorValue = null
    this.matchingAll = false
    this.update()
    this.changed()
    if (focused) {
      const target = this.header?.disabled ? null : this.header
      ;(target ?? this.selectable[0] ?? this.part("table-scroll"))?.focus()
    }
  }

  // The bar's "Select all 1,234": on, every matching row; pressed again, the rows shown. The
  // toggle stays where it is, so focus stays on it.
  matchAll() {
    this.matchingAll = !this.matchingAll
    this.update()
    this.changed()
  }

  mark(value, on) {
    if (on) this.selected.add(value)
    else this.selected.delete(value)
  }

  schedule() {
    if (this.scheduled) return
    this.scheduled = true
    queueMicrotask(() => {
      this.scheduled = false
      if (!this.element.isConnected) return
      this.scan()
      this.update()
    })
  }

  // Writes the selection to the page, and only what differs, so a click restyles one row. No
  // layout is read.
  update() {
    const present = new Set()
    let shown = 0
    let shownSelected = 0
    for (const box of this.rows) {
      if (this.matchingAll && selectable(box)) this.selected.add(box.value)
      const on = this.selected.has(box.value)
      present.add(box.value)
      if (box.checked !== on) box.checked = on
      const row = box.closest("tr")
      if (row && row.hasAttribute("data-lc-selected") !== on)
        row.toggleAttribute("data-lc-selected", on)
      if (selectable(box)) {
        shown++
        if (on) shownSelected++
      }
    }
    for (const value of this.selected) if (!present.has(value)) this.selected.delete(value)
    if (!present.has(this.anchorValue)) this.anchorValue = null
    const count = this.selected.size
    const all = shown > 0 && shownSelected === shown
    if (this.matchingAll && !all) this.matchingAll = false
    this.updateMatching(all, shown)

    const header = this.header
    if (header) {
      if (header.checked !== all) header.checked = all
      const mixed = shownSelected > 0 && !all
      if (header.indeterminate !== mixed) header.indeterminate = mixed
      if (header.disabled !== (shown === 0)) header.disabled = shown === 0
    }
    const text = this.matchingAll
      ? this.all
      : (count === 1 ? this.one : this.other).replace("%{count}", count)
    const counter = this.part("table-count")
    if (counter && counter.textContent !== text) counter.textContent = text
    const bar = this.part("table-bar")
    if (bar && bar.hidden !== (count === 0)) bar.hidden = count === 0
    const said = this.matchingAll ? -1 : count
    const status = this.part("table-status")
    if (status && said !== this.announced) {
      this.announced = said
      status.textContent = text
    }
  }

  // The toggle shows while every row shown is selected and more rows match than show; its field
  // goes with the form only while it is pressed.
  updateMatching(all, shown) {
    const toggle = this.part("table-matching")
    if (!toggle) return
    const offered = this.matchingAll || (all && this.matching > shown)
    if (toggle.hidden === offered) toggle.hidden = !offered
    const pressed = String(this.matchingAll)
    if (toggle.getAttribute("aria-pressed") !== pressed)
      toggle.setAttribute("aria-pressed", pressed)
    const field = this.part("table-matching-field")
    if (field && field.disabled === this.matchingAll) field.disabled = !this.matchingAll
  }

  changed() {
    this.dispatch("change", {
      cancelable: false,
      detail: { values: [...this.selected], matching: this.matchingAll },
    })
  }

  // The rows a range and the header checkbox reach: enabled, in a row that isn't hidden.
  get selectable() {
    return this.rows.filter(selectable)
  }
}

// Ignore the bar and header attributes that update() writes itself.
function rowsChanged(record) {
  if (record.attributeName === "hidden") return record.target.matches("tr, tbody")
  if (record.attributeName === "disabled") return record.target.matches(ROWS)
  return [...record.addedNodes, ...record.removedNodes].some(
    (node) => node.nodeType === Node.ELEMENT_NODE,
  )
}

function selectable(box) {
  return !box.disabled && !box.closest("tr[hidden], tbody[hidden]")
}
