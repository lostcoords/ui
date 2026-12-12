import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["frame"]

  resize({ detail: { value } }) {
    this.frameTarget.style.maxWidth = value === "mobile" ? "390px" : ""
  }
}
