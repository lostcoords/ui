import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["list", "blank", "total", "region", "notice", "status"]

  connect() {
    // A restored page may have a gap, or no people left at all.
    const ids = Array.from(this.listTarget.children, (row) => Number(row.id.split("-").at(-1)))
    this.next = Math.max(-1, ...ids) + 1
  }

  edit() {
    this.statusTarget.textContent = ""
    const fields = this.listTarget.querySelectorAll('input[name^="yen"]:enabled')
    const sum = Array.from(fields).reduce((total, field) => total + Number(field.value), 0)
    this.totalTarget.textContent = Number.isSafeInteger(sum) ? `¥${sum.toLocaleString("en")}` : "—"
  }

  add() {
    const row = this.blankTarget.content.firstElementChild.cloneNode(true)
    const id = this.next++
    row.id = row.id.replace(/new$/, id)
    for (const input of row.querySelectorAll("input")) {
      input.name = input.name.replace("new", id)
    }
    for (const control of row.querySelectorAll("[aria-label]")) {
      control.ariaLabel = control.ariaLabel.replace(/new$/, id + 1)
    }
    row.dataset.lcMotion = "added"
    this.listTarget.append(row)
    row.querySelector("input").focus()
    this.edit()
  }

  remove({ currentTarget }) {
    const row = currentTarget.closest("li")
    const rows = Array.from(this.listTarget.children).filter((item) => !item.inert)
    const index = rows.indexOf(row)
    const next = rows[index + 1] ?? rows[index - 1]
    const focus = next?.querySelector("button") ?? this.element.querySelector("button")
    focus.focus()
    this.removed = { row, index }
    row.inert = true
    for (const input of row.querySelectorAll("input")) input.disabled = true
    delete row.dataset.lcMotion
    row.dataset.lcLeaving = "local"
    Promise.allSettled(row.getAnimations().map((animation) => animation.finished)).then(() => {
      if (row.inert) row.remove()
    })
    this.regionTarget.replaceChildren(this.noticeTarget.content.cloneNode(true))
    this.edit()
  }

  undo() {
    if (!this.removed) return
    const { row, index } = this.removed
    this.removed = null
    delete row.dataset.lcLeaving
    row.inert = false
    for (const input of row.querySelectorAll("input")) input.disabled = false
    if (!row.isConnected) this.listTarget.insertBefore(row, this.listTarget.children[index] ?? null)
    row.querySelector("input").focus()
    this.edit()
  }

  async save(event) {
    event.preventDefault()
    const button = event.currentTarget.querySelector('[type="submit"]')
    if (button.disabled) return
    button.disabled = true
    const snapshot = new FormData(event.currentTarget)
    this.statusTarget.textContent = "Saving…"
    try {
      await this.persist(snapshot)
      if (this.statusTarget.textContent) this.statusTarget.textContent = "Split saved."
    } catch {
      this.statusTarget.textContent = "Couldn’t save. Your changes are here. Try again."
    } finally {
      button.disabled = false
    }
  }

  // Replace this local save with a request. A reply never replaces the editor.
  async persist(snapshot) {
    this.saved = snapshot
  }
}
