import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["person", "search", "error", "status"]

  search() {
    this.searchTarget.hidden = false
    this.searchTarget.querySelector("input").focus()
  }

  choose({ detail: { option, value, label } }) {
    if (!option) return
    this.element.elements.payer.value = value
    this.personTarget.textContent = label
    this.cancel()
    this.edit()
  }

  cancel() {
    this.personTarget.focus()
    this.searchTarget.hidden = true
    const query = this.searchTarget.querySelector("input")
    query.value = ""
    query.dispatchEvent(new Event("input", { bubbles: true }))
  }

  edit(event) {
    this.statusTarget.textContent = ""
    if (event?.target.name !== "amount") return
    event.target.removeAttribute("aria-invalid")
    this.errorTarget.hidden = true
    this.errorTarget.textContent = ""
  }

  save(event) {
    event.preventDefault()
    const form = this.element
    const draft = new FormData(form)
    if (!/^[1-9]\d*$/.test(draft.get("amount"))) {
      this.errorTarget.textContent = "Enter at least ¥1 in whole yen."
      this.errorTarget.hidden = false
      form.elements.amount.setAttribute("aria-invalid", "true")
      form.elements.amount.focus()
      return
    }
    // The static demo saves locally. An app sends this snapshot to its expense endpoint.
    this.saved = draft
    this.statusTarget.textContent = "Expense saved."
  }
}
