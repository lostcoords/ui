import { LcController } from "../helpers/controller.js"

const ROWS = "td[data-slot=table-select] input[type=checkbox]"
const HEADER = "th[data-slot=table-select] input[type=checkbox]"

export default class extends LcController {
  static attrs = { one: String, other: String, all: String, matching: Number }
  static on = {
    change: { "": "change" },
    click: { "": "pick", "table-clear": "clear", "table-matching": "matchAll" },
    keydown: { "": "key" },
  }

  initialize() {
    this.selected = new Set()
    this.anchor = null
    this.matchingAll = false
    this.rows = []
    this.header = null
  }

  setup() {
    this.announced = this.selected.size
    this.scan()
    this.update()
    this.rowWatch = new MutationObserver((records) => {
      if (records.some((record) => [...record.addedNodes, ...record.removedNodes].some(isElement)))
        this.schedule()
    })
    this.rowWatch.observe(this.element, { childList: true, subtree: true })
    this.listen(document, "lc:arrive", ({ detail: { target } }) => {
      if (target.contains(this.element) || this.element.contains(target)) this.schedule()
    })
  }

  teardown() {
    this.rowWatch.disconnect()
  }

  scan() {
    const own = (box) => box.closest(`[data-controller~="${this.identifier}"]`) === this.element
    const known = new Set(this.rows)
    this.rows = [...this.element.querySelectorAll(ROWS)].filter(own)
    for (const box of this.rows) if (box.checked && !known.has(box)) this.selected.add(box.value)
    this.header = [...this.element.querySelectorAll(HEADER)].find(own) ?? null
  }

  key(event) {
    if (event.key === "Escape") this.clear(event)
    else if (event.key === " " && event.shiftKey) this.extending = event.target
  }

  pick(event) {
    const box = event.target
    const extend = event.shiftKey || this.extending === box
    this.extending = null
    if (!extend || !this.rows.includes(box)) return

    const rows = this.selectable
    const [from, to] = [rows.indexOf(this.anchor), rows.indexOf(box)].sort((a, b) => a - b)
    if (from < 0) return
    for (const row of rows.slice(from, to + 1)) this.mark(row.value, box.checked)
  }

  change(event) {
    const box = event.target
    if (this.header && box === this.header) {
      for (const row of this.selectable) this.mark(row.value, box.checked)
      this.anchor = null
    } else if (this.rows.includes(box)) {
      this.mark(box.value, box.checked)
      this.anchor = box
    } else return
    if (!box.checked) this.matchingAll = false

    this.update()
    this.changed()
  }

  clear(event) {
    if (this.selected.size === 0) return
    if (event.type === "keydown") event.preventDefault()

    const focused =
      event.type === "click" || this.part("table-bar")?.contains(document.activeElement)
    this.selected.clear()
    this.anchor = null
    this.matchingAll = false
    this.update()
    this.changed()
    if (focused) (this.header ?? this.rows[0])?.focus()
  }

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
    const count = this.selected.size
    const all = shown > 0 && shownSelected === shown
    if (this.matchingAll && !all) this.matchingAll = false
    this.updateMatching(all, shown)

    const header = this.header
    if (header) {
      if (header.checked !== all) header.checked = all
      if (header.indeterminate !== (count > 0 && !all)) header.indeterminate = count > 0 && !all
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

  get selectable() {
    return this.rows.filter(selectable)
  }
}

const isElement = (node) => node.nodeType === Node.ELEMENT_NODE

function selectable(box) {
  return !box.disabled && !box.closest("tr[hidden], tbody[hidden]")
}
