import { LcController } from "lostcoords/ui/helpers/controller"
import { accepts, carriesFiles, formatSize, shrink } from "lostcoords/ui/helpers/files"
import { onFormReset } from "lostcoords/ui/helpers/form_reset"

// A drop zone around a file input, or the input itself (form.file_field with limits). A dropped file
// goes to the input as a picked one would, so a form and other controllers need no drop code.
//
// Whatever arrives, picked or dropped, passes the same checks before it is the input's: the input's
// accept list, then max-edge, which shrinks an image (and so leaves out its EXIF), then max-bytes
// and max-total on what is left, and for a multiple input the same file twice is one. A file that
// fails is left out with a message; the others stay. A multiple input collects what arrives, and
// each row of the list takes one file out again. The input's own input and change events stop at
// the zone and fire again, once, when the files are settled, so a form hears the files it sends.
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
    this.batch = { queue: Promise.resolve() }
    onFormReset(
      this,
      () => this.input,
      () => {
        this.batch = { queue: Promise.resolve() }
        this.chosen = []
        this.input.value = ""
        this.report([])
        this.render()
      },
    )
    this.render()
  }

  teardown() {
    this.batch = null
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

  // The input's own input event: the zone says it again once the files are settled.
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
    // An earlier pick can still be resizing. Remove by identity when the pick settles.
    this.adopt(null, this.chosen[at])
    this.input.focus({ preventScroll: true })
  }

  // One arrival at a time: a second drop waits for the first one's shrinking.
  adopt(incoming, removed) {
    // A reset starts a fresh queue without waiting for discarded photos to decode.
    const batch = this.batch
    batch.queue = batch.queue.then(() => {
      if (batch === this.batch) return this.settle(incoming, removed, batch)
    })
    return batch.queue
  }

  async settle(incoming, removed, batch) {
    const refused = []
    let kept = this.chosen.filter((file) => file !== removed)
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
      if (batch !== this.batch) return
      let total = kept.reduce((bytes, file) => bytes + file.size, 0)
      for (const file of arriving) {
        if (this.maxBytes && file.size > this.maxBytes) {
          refused.push(this.say("tooLarge", { name: file.name, max: formatSize(this.maxBytes) }))
        } else if (kept.some((have) => same(have, file))) {
          // The same file twice is one.
        } else if (this.maxTotal && total + file.size > this.maxTotal) {
          refused.push(
            this.say("totalTooLarge", { name: file.name, max: formatSize(this.maxTotal) }),
          )
        } else {
          kept.push(file)
          total += file.size
        }
      }
      // A refused pick in a single input leaves what was chosen before it.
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

  // The refused files' messages in the zone's error part, or where the zone is the bare input, in
  // the browser's own validation bubble.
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

  // The input and change a pick would fire, now that the input holds what goes with the form.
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

// The same file picked or dropped twice: name, size and modified time together are as near to
// identity as a browser says.
const same = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified
