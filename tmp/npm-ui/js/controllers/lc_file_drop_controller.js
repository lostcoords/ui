import { LcController } from "../helpers/controller.js"
import { accepts, carriesFiles, formatSize, shrink } from "../helpers/files.js"

export default class extends LcController {
  static attrs = {
    maxBytes: Number,
    maxTotal: Number,
    maxEdge: Number,
    tooLarge: String,
    totalTooLarge: String,
    wrongType: String,
    removeLabel: String,
  }
  static on = {
    dragover: { "": "over" },
    dragleave: { "": "leave" },
    drop: { "": "drop" },
    input: { "": "hold" },
    change: { "": "pick" },
    click: { "file-drop-remove": "remove" },
  }

  setup() {
    this.chosen = [...this.input.files]
    this.urls = []
    this.queue = Promise.resolve()
    this.render()
  }

  teardown() {
    this.revoke()
  }

  get input() {
    return this.element.matches("input")
      ? this.element
      : this.element.querySelector("input[type=file]")
  }

  over(event) {
    if (this.input.disabled || !carriesFiles(event)) return
    event.preventDefault()
    this.element.toggleAttribute("data-dragging", true)
  }

  leave(event) {
    if (!this.element.contains(event.relatedTarget)) this.element.removeAttribute("data-dragging")
  }

  drop(event) {
    if (this.input.disabled || !carriesFiles(event)) return
    event.preventDefault()
    this.element.removeAttribute("data-dragging")
    this.adopt([...event.dataTransfer.files])
  }

  hold(event) {
    if (!this.announcing) event.stopPropagation()
  }

  pick(event) {
    if (this.announcing) return
    event.stopPropagation()
    this.adopt([...this.input.files])
  }

  remove(_event, button) {
    const row = button.closest("[data-slot=file-drop-file]")
    const at = [...this.part("file-drop-files").children].indexOf(row)
    this.adopt(
      null,
      this.chosen.filter((_, index) => index !== at),
    )
    this.input.focus({ preventScroll: true })
  }

  adopt(incoming, removed) {
    this.queue = this.queue.then(() => this.settle(incoming, removed))
    return this.queue
  }

  async settle(incoming, removed) {
    const refused = []
    let kept = removed ?? [...this.chosen]
    if (incoming) {
      const multiple = this.input.multiple
      if (!multiple) kept = []
      let arriving = (multiple ? incoming : incoming.slice(0, 1)).filter((file) => {
        const fits = accepts(this.input.accept, file)
        if (!fits) refused.push(this.say("wrongType", { name: file.name }))
        return fits
      })
      if (this.maxEdge)
        arriving = await Promise.all(
          arriving.map(async (file) => (await shrink(file, this.maxEdge)) ?? file),
        )
      let total = kept.reduce((bytes, file) => bytes + file.size, 0)
      for (const file of arriving) {
        if (this.maxBytes && file.size > this.maxBytes) {
          refused.push(this.say("tooLarge", { name: file.name, max: formatSize(this.maxBytes) }))
        } else if (kept.some((have) => same(have, file))) {
        } else if (this.maxTotal && total + file.size > this.maxTotal) {
          refused.push(
            this.say("totalTooLarge", { name: file.name, max: formatSize(this.maxTotal) }),
          )
        } else {
          kept.push(file)
          total += file.size
        }
      }
      if (!multiple && !kept.length) kept = [...this.chosen]
    }
    this.report(refused)
    if (kept.length === this.chosen.length && kept.every((file, at) => file === this.chosen[at])) {
      this.write(kept)
      return
    }
    this.chosen = kept
    this.write(kept)
    this.render()
    this.announce()
  }

  say(key, values) {
    return this[key].replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "")
  }

  write(files) {
    const transfer = new DataTransfer()
    for (const file of files) transfer.items.add(file)
    this.input.files = transfer.files
  }

  report(messages) {
    const text = messages.join(" ")
    const error = this.part("file-drop-error")
    if (error) {
      error.textContent = text
      error.hidden = !text
    } else if (text) {
      this.input.setCustomValidity(text)
      this.input.reportValidity()
      this.input.setCustomValidity("")
    }
  }

  render() {
    this.element.toggleAttribute("data-filled", this.chosen.length > 0)
    const files = this.part("file-drop-files")
    const template = this.part("file-drop-template")
    if (!files || !template) return
    this.revoke()
    const rows = this.chosen.map((file) => {
      const row = template.content.firstElementChild.cloneNode(true)
      row.querySelector("[data-slot=file-drop-name]").textContent = file.name
      row.querySelector("[data-slot=file-drop-size]").textContent = formatSize(file.size)
      const remove = row.querySelector("[data-slot=file-drop-remove]")
      remove.setAttribute("aria-label", this.removeLabel.replace("{name}", file.name))
      const thumb = row.querySelector("[data-slot=file-drop-thumb]")
      if (thumb && file.type.startsWith("image/")) {
        const url = URL.createObjectURL(file)
        this.urls.push(url)
        thumb.src = url
        thumb.hidden = false
      }
      return row
    })
    files.replaceChildren(...rows)
  }

  revoke() {
    for (const url of this.urls ?? []) URL.revokeObjectURL(url)
    this.urls = []
  }

  announce() {
    this.announcing = true
    try {
      this.input.dispatchEvent(new Event("input", { bubbles: true }))
      this.input.dispatchEvent(new Event("change", { bubbles: true }))
    } finally {
      this.announcing = false
    }
    this.dispatch("change", { cancelable: false, detail: { files: [...this.chosen] } })
  }
}

const same = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified
