import { Controller } from "@hotwired/stimulus"

// Row selection in an lc_table: one controller on the table's wrapper, never one per row. The
// selected rows are a set of their checkboxes' values, which every change writes back to the page:
// each checkbox's checked, data-lc-selected on its row, the header checkbox (checked, or mixed while
// some rows are), and the bar with its count, which a polite status reads out. A morph that renders
// the rows again, or a stream that adds or replaces one, keeps the selection by value; a row that
// goes takes its value with it. Shift-click sets the rows between the last one clicked and this one
// to its state, Escape clears. A choice by the person dispatches lc-table:change with { values }.
const REFRESHES = ["turbo:morph", "turbo:morph-element", "turbo:frame-render"]

export default class extends Controller {
  static targets = ["row", "all", "bar", "count", "status"]
  static values = { one: String, other: String }

  initialize() {
    this.selected = new Set()
    this.anchor = null
    // A morph or a frame render that reaches the table, from around it or inside it.
    this.refresh = ({ target }) => {
      if (target.contains(this.element) || this.element.contains(target)) this.schedule()
    }
  }

  connect() {
    for (const type of REFRESHES) document.addEventListener(type, this.refresh)
    this.announced = this.selected.size
    this.update()
  }

  disconnect() {
    for (const type of REFRESHES) document.removeEventListener(type, this.refresh)
  }

  // A row rendered selected starts selected. Rows come and go in batches (the first render, a
  // page of a list, a stream): one update follows each batch.
  rowTargetConnected(box) {
    if (box.checked) this.selected.add(box.value)
    this.schedule()
  }

  rowTargetDisconnected() {
    this.schedule()
  }

  // Escape clears. Shift+Space on a row extends like a shift-click: Firefox's click from the
  // keyboard says nothing of Shift.
  key(event) {
    if (event.key === "Escape") this.clear(event)
    else if (event.key === " " && event.shiftKey) this.extending = event.target
  }

  // The click lands before the change, with the box already toggled: a shift-click sets the range
  // here, and change() then updates once.
  pick(event) {
    const box = event.target
    const extend = event.shiftKey || this.extending === box
    this.extending = null
    if (!extend || !this.rowTargets.includes(box)) return

    const rows = this.selectable
    const [from, to] = [rows.indexOf(this.anchor), rows.indexOf(box)].sort((a, b) => a - b)
    if (from < 0) return
    for (const row of rows.slice(from, to + 1)) this.mark(row.value, box.checked)
  }

  change(event) {
    const box = event.target
    if (this.hasAllTarget && box === this.allTarget) {
      for (const row of this.selectable) this.mark(row.value, box.checked)
      this.anchor = null
    } else if (this.rowTargets.includes(box)) {
      this.mark(box.value, box.checked)
      this.anchor = box
    } else return

    this.update()
    this.changed()
  }

  // Escape, or the bar's clear button. The bar hides, so focus in it, or the press on its button
  // (Safari doesn't focus a button it presses), moves to the header checkbox or the first row.
  clear(event) {
    if (this.selected.size === 0) return
    if (event.type === "keydown") event.preventDefault()

    const focused =
      event.type === "click" ||
      (this.hasBarTarget && this.barTarget.contains(document.activeElement))
    this.selected.clear()
    this.anchor = null
    this.update()
    this.changed()
    if (focused) (this.hasAllTarget ? this.allTarget : this.rowTargets[0])?.focus()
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
      if (this.element.isConnected) this.update()
    })
  }

  // Writes the selection to the page, and only what differs, so a click restyles one row. No
  // layout is read.
  update() {
    const present = new Set()
    let shown = 0
    let shownSelected = 0
    for (const box of this.rowTargets) {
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
    const count = this.selected.size

    if (this.hasAllTarget) {
      const all = shown > 0 && shownSelected === shown
      if (this.allTarget.checked !== all) this.allTarget.checked = all
      if (this.allTarget.indeterminate !== (count > 0 && !all))
        this.allTarget.indeterminate = count > 0 && !all
      if (this.allTarget.disabled !== (shown === 0)) this.allTarget.disabled = shown === 0
    }
    const text = (count === 1 ? this.oneValue : this.otherValue).replace("%{count}", count)
    if (this.hasCountTarget && this.countTarget.textContent !== text)
      this.countTarget.textContent = text
    if (this.hasBarTarget && this.barTarget.hidden !== (count === 0))
      this.barTarget.hidden = count === 0
    if (this.hasStatusTarget && count !== this.announced) {
      this.announced = count
      this.statusTarget.textContent = text
    }
  }

  changed() {
    this.dispatch("change", { detail: { values: [...this.selected] } })
  }

  // The rows a range and the header checkbox reach: enabled, in a row that isn't hidden.
  get selectable() {
    return this.rowTargets.filter(selectable)
  }
}

function selectable(box) {
  return !box.disabled && !box.closest("tr[hidden], tbody[hidden]")
}
