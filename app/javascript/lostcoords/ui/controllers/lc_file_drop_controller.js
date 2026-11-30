import { Controller } from "@hotwired/stimulus"

// Whether the input's accept list takes the file: an extension, a type or a type family.
function accepts(accept, file) {
  const tokens = accept
    .split(",")
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean)
  if (!tokens.length) return true
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return tokens.some((token) =>
    token.startsWith(".")
      ? name.endsWith(token)
      : token.endsWith("/*")
        ? type.startsWith(token.slice(0, -1))
        : type === token,
  )
}

// A drop zone around a file input. A dropped file goes to the input, which then fires input and
// change as if the file had been picked, so a form and other controllers need no drop code.
export default class extends Controller {
  static targets = ["files"]

  get input() {
    return this.element.querySelector("input[type=file]")
  }

  over(event) {
    if (this.input.disabled || !event.dataTransfer?.types.includes("Files")) return
    event.preventDefault()
    this.element.toggleAttribute("data-dragging", true)
  }

  leave(event) {
    if (!this.element.contains(event.relatedTarget)) this.element.removeAttribute("data-dragging")
  }

  drop(event) {
    if (this.input.disabled || !event.dataTransfer?.types.includes("Files")) return
    event.preventDefault()
    this.element.removeAttribute("data-dragging")
    const dropped = [...event.dataTransfer.files].filter((file) => accepts(this.input.accept, file))
    const files = this.input.multiple ? dropped : dropped.slice(0, 1)
    if (!files.length) return
    const transfer = new DataTransfer()
    for (const file of files) transfer.items.add(file)
    this.input.files = transfer.files
    this.input.dispatchEvent(new Event("input", { bubbles: true }))
    this.input.dispatchEvent(new Event("change", { bubbles: true }))
  }

  list() {
    if (this.hasFilesTarget)
      this.filesTarget.textContent = [...this.input.files].map((file) => file.name).join(", ")
  }
}
