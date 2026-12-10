import { Controller } from "@hotwired/stimulus"
import {
  centred,
  clamp,
  outputSize,
  pan,
  placement,
  source,
  zoomAt,
} from "lostcoords/ui/helpers/crop"
import { closeDialog, openDialog } from "lostcoords/ui/helpers/dialog"
import { accepts, carriesFiles } from "lostcoords/ui/helpers/files"

// A press of an arrow key moves the photo by this share of what shows; with Shift, five times as far.
const NUDGE = 0.02
const ZOOM_STEP = 1.1

// lc_avatar_upload. A picked or dropped image opens the crop dialog; Use photo draws the crop to a
// canvas and puts that image in the file input in place of the picked file, so the form, and Active
// Storage's direct upload, send a small square image. The browser draws the photo with its EXIF
// orientation applied, and the canvas writes none of the EXIF data back, a place included. Cancel
// puts back the file the input held before. The photo on the stage moves by transform only.
export default class extends Controller {
  static targets = ["input", "avatar", "remove", "dialog", "stage", "image", "zoom", "message"]
  static values = { cropSize: { type: Number, default: 512 }, original: String }

  disconnect() {
    this.stopPress()
    this.unregister?.()
    for (const url of [this.pickedUrl, this.previewUrl]) if (url) URL.revokeObjectURL(url)
  }

  // ── Picking ──────────────────────────────────────────────────────────────

  over(event) {
    if (this.inputTarget.disabled || !carriesFiles(event)) return
    event.preventDefault()
    this.element.toggleAttribute("data-dragging", true)
  }

  leave(event) {
    if (!this.element.contains(event.relatedTarget)) this.element.removeAttribute("data-dragging")
  }

  drop(event) {
    if (this.inputTarget.disabled || !carriesFiles(event)) return
    event.preventDefault()
    this.element.removeAttribute("data-dragging")
    const file = [...event.dataTransfer.files].find((dropped) =>
      accepts(this.inputTarget.accept, dropped),
    )
    if (file) this.load(file)
  }

  pick() {
    const file = this.inputTarget.files[0]
    if (file) this.load(file)
    else this.setFile(this.applied)
  }

  async load(file) {
    this.messageTarget.textContent = ""
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.src = url
    try {
      await image.decode()
    } catch {
      // A photo this browser can't draw, such as HEIC outside Safari, goes up as it was picked and
      // the server decides what to do with it.
      URL.revokeObjectURL(url)
      this.setFile(file)
      this.applied = file
      this.messageTarget.textContent = this.messageTarget.dataset.unreadable
      return
    }
    if (!this.element.isConnected) return URL.revokeObjectURL(url)

    if (this.pickedUrl) URL.revokeObjectURL(this.pickedUrl)
    this.pickedUrl = url
    this.picked = { image, name: file.name }
    this.photo = { width: image.naturalWidth, height: image.naturalHeight }
    this.crop = centred(this.photo)
    const { width, height } = placement(this.photo, this.crop)
    Object.assign(this.imageTarget.style, { width, height })
    this.imageTarget.src = url
    this.render()
    if (!this.dialogTarget.open)
      this.unregister = openDialog(this.dialogTarget, { close: () => this.cancel() })
    this.stageTarget.focus({ preventScroll: true })
  }

  // ── The crop ─────────────────────────────────────────────────────────────

  press(event) {
    if (!this.photo || (event.pointerType === "mouse" && event.button !== 0)) return
    event.preventDefault()
    this.stageTarget.focus({ preventScroll: true })
    try {
      this.stageTarget.setPointerCapture(event.pointerId)
    } catch {
      // A pointer the browser no longer tracks has nothing to capture.
    }
    if (!this.pointers) {
      // The stage's box, read once per gesture, before it writes anything.
      const box = this.stageTarget.getBoundingClientRect()
      this.pointers = new Map()
      this.box = { left: box.left, top: box.top, size: box.width }
      this.onMove = (moved) => this.move(moved)
      this.onUp = (up) => this.lift(up)
      this.stageTarget.addEventListener("pointermove", this.onMove)
      this.stageTarget.addEventListener("pointerup", this.onUp)
      this.stageTarget.addEventListener("pointercancel", this.onUp)
      this.stageTarget.toggleAttribute("data-panning", true)
    }
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }

  // One pointer pans; two pinch, zooming about their midpoint as it moves.
  move(event) {
    const last = this.pointers?.get(event.pointerId)
    if (!last) return
    const before = this.spread()
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const after = this.spread()
    if (before && after) {
      const at = {
        x: (after.x - this.box.left) / this.box.size,
        y: (after.y - this.box.top) / this.box.size,
      }
      this.crop = zoomAt(
        this.photo,
        this.crop,
        (this.crop.zoom * after.distance) / before.distance,
        at,
      )
      this.crop = pan(this.photo, this.crop, after.x - before.x, after.y - before.y, this.box.size)
    } else {
      this.crop = pan(
        this.photo,
        this.crop,
        event.clientX - last.x,
        event.clientY - last.y,
        this.box.size,
      )
    }
    this.render()
  }

  // The midpoint of two pointers and the distance between them, or null for one.
  spread() {
    if (this.pointers.size < 2) return null
    const [a, b] = [...this.pointers.values()]
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
    }
  }

  lift(event) {
    this.pointers?.delete(event.pointerId)
    if (!this.pointers?.size) this.stopPress()
  }

  stopPress() {
    if (!this.pointers) return
    this.pointers = null
    this.stageTarget.removeEventListener("pointermove", this.onMove)
    this.stageTarget.removeEventListener("pointerup", this.onUp)
    this.stageTarget.removeEventListener("pointercancel", this.onUp)
    this.stageTarget.removeAttribute("data-panning")
  }

  // A wheel, or a trackpad's pinch (which arrives as a wheel with ctrlKey), zooms about the pointer.
  wheel(event) {
    if (!this.photo) return
    event.preventDefault()
    const box = this.stageTarget.getBoundingClientRect()
    const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1
    const zoom = this.crop.zoom * Math.exp(-event.deltaY * lines * (event.ctrlKey ? 0.01 : 0.002))
    const at = {
      x: (event.clientX - box.left) / box.width,
      y: (event.clientY - box.top) / box.height,
    }
    this.crop = zoomAt(this.photo, this.crop, zoom, at)
    this.render()
  }

  // The arrow keys move the photo as a drag would, + and − zoom, 0 shows the whole photo again.
  nudge(event) {
    if (!this.photo || event.altKey || event.ctrlKey || event.metaKey) return
    const step = NUDGE * (event.shiftKey ? 5 : 1)
    const moves = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    if (moves[event.key]) {
      const [dx, dy] = moves[event.key]
      this.crop = pan(this.photo, this.crop, dx, dy, 1)
    } else if (event.key === "+" || event.key === "=") {
      this.crop = zoomAt(this.photo, this.crop, this.crop.zoom * ZOOM_STEP)
    } else if (event.key === "-" || event.key === "_") {
      this.crop = zoomAt(this.photo, this.crop, this.crop.zoom / ZOOM_STEP)
    } else if (event.key === "0") {
      this.crop = centred(this.photo)
    } else {
      return
    }
    event.preventDefault()
    this.render()
  }

  zoom() {
    if (this.photo) this.crop = zoomAt(this.photo, this.crop, Number(this.zoomTarget.value))
    this.render({ slider: false })
  }

  render({ slider = true } = {}) {
    if (!this.photo) return
    this.crop = clamp(this.photo, this.crop)
    this.imageTarget.style.transform = placement(this.photo, this.crop).transform
    if (slider) this.zoomTarget.value = String(this.crop.zoom)
  }

  // ── Finishing ────────────────────────────────────────────────────────────

  async apply() {
    if (!this.photo) return
    const { sx, sy, side } = source(this.photo, this.crop)
    const edge = outputSize(side, this.cropSizeValue)
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = edge
    const context = canvas.getContext("2d")
    context.imageSmoothingQuality = "high"
    context.drawImage(this.picked.image, sx, sy, side, side, 0, 0, edge, edge)
    let blob = await encode(canvas, "image/webp")
    // Safari encodes no WebP and hands back a PNG; a JPEG is a tenth of its size. A JPEG has no
    // transparency, so a transparent photo gets the page's white behind it, as most apps show it.
    if (blob?.type !== "image/webp") {
      context.globalCompositeOperation = "destination-over"
      context.fillStyle = "white"
      context.fillRect(0, 0, edge, edge)
      blob = await encode(canvas, "image/jpeg")
    }
    if (!blob || !this.dialogTarget.open) return

    const extension = blob.type === "image/webp" ? "webp" : "jpg"
    const name = `${this.picked.name.replace(/\.[^.]*$/, "") || "avatar"}.${extension}`
    const file = new File([blob], name, { type: blob.type, lastModified: Date.now() })
    this.applied = file
    this.setFile(file)
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl)
    this.previewUrl = URL.createObjectURL(file)
    this.showPhoto(this.previewUrl)
    if (this.hasRemoveTarget) this.removeTarget.checked = false
    this.close()
    this.dispatch("change", { detail: { file } })
  }

  // Cancel, the ✕, Escape and Back: the input holds what it held before the pick.
  cancel() {
    this.setFile(this.applied)
    this.close()
  }

  close() {
    this.stopPress()
    this.photo = null
    closeDialog(this.dialogTarget).then(() => {
      if (this.photo) return
      this.imageTarget.removeAttribute("src")
      if (this.pickedUrl) URL.revokeObjectURL(this.pickedUrl)
      this.pickedUrl = null
    })
  }

  // Remove photo: the stylesheet hides the photo while it is checked. A cropped photo not yet sent
  // goes, and the avatar shows the photo the server has, if any, should the box be unchecked.
  remove() {
    if (!this.removeTarget.checked) return
    this.applied = null
    this.setFile(null)
    if (this.originalValue) this.showPhoto(this.originalValue)
    else {
      this.avatarTarget.querySelector('[data-slot="avatar-image"]')?.remove()
      this.element.dataset.state = "empty"
      this.removeTarget.checked = false
    }
    this.dispatch("change", { detail: { file: null } })
  }

  showPhoto(url) {
    let photo = this.avatarTarget.querySelector('[data-slot="avatar-image"]')
    if (!photo) {
      photo = document.createElement("img")
      Object.assign(photo, { alt: "", decoding: "async" })
      photo.dataset.slot = "avatar-image"
      this.avatarTarget.append(photo)
    }
    photo.src = url
    this.element.dataset.state = "photo"
  }

  setFile(file) {
    const transfer = new DataTransfer()
    if (file) transfer.items.add(file)
    this.inputTarget.files = transfer.files
  }
}

const encode = (canvas, type) => new Promise((resolve) => canvas.toBlob(resolve, type, 0.9))
