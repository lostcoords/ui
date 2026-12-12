import { ask } from "../helpers/confirm.js"
import { LcController } from "../helpers/controller.js"
import {
  centred,
  clamp,
  matrix,
  outputSize,
  pan,
  placement,
  rotate,
  side,
  zoomAt,
} from "../helpers/crop.js"
import { closeDialog, isDialogOpen, openDialog } from "../helpers/dialog.js"
import { accepts, carriesFiles, encodeCanvas } from "../helpers/files.js"

const NUDGE = 0.02
const ZOOM_STEP = 1.1
const LATIN = /^\p{Script=Latin}\p{M}*$/u

export default class extends LcController {
  static attrs = {
    cropSize: { type: Number, default: 512 },
    original: String,
    initialsFrom: String,
    removeConfirm: String,
  }
  static on = {
    dragover: { "": "over" },
    dragleave: { "": "leave" },
    drop: { "": "drop" },
    input: {
      "avatar-upload-input": "hold",
      "avatar-upload-toggle": "remove",
      "avatar-upload-zoom-slider": "zoom",
      "avatar-upload-straighten": "straighten",
    },
    change: {
      "avatar-upload-input": "pick",
      "avatar-upload-zoom-slider": "hold",
      "avatar-upload-straighten": "hold",
    },
    click: {
      "avatar-upload-menu-change": "choose",
      "avatar-upload-menu-remove": "discard",
      "avatar-upload-zoom-out": "zoomOut",
      "avatar-upload-zoom-in": "zoomIn",
      "avatar-upload-turn-left": "turnLeft",
      "avatar-upload-turn-right": "turnRight",
      "avatar-upload-apply": "apply",
    },
    pointerdown: { "avatar-upload-stage": "press" },
    keydown: { "avatar-upload-stage": "nudge" },
    wheel: { "avatar-upload-stage": "wheel" },
  }

  setup() {
    if (!this.initialsFrom) return
    const avatar = this.avatarElement
    this.rendered = {
      initials: avatar?.querySelector("[data-slot=avatar-initials]")?.textContent ?? "",
      label: avatar?.getAttribute("aria-label"),
    }
    this.listen(document, "input", ({ target }) => {
      if (target.id === this.initialsFrom) this.follow(target.value)
    })
  }

  teardown() {
    this.stopPress()
    this.unregister?.()
    for (const url of [this.pickedUrl, this.previewUrl]) if (url) URL.revokeObjectURL(url)
  }

  get input() {
    return this.part("avatar-upload-input")
  }

  get stage() {
    return this.part("avatar-upload-stage")
  }

  get dialog() {
    return this.stage?.closest("dialog")
  }

  get image() {
    return this.part("avatar-upload-image")
  }

  get message() {
    return this.part("avatar-upload-message")
  }

  get zoomSlider() {
    return this.part("avatar-upload-zoom-slider")
  }

  get straightener() {
    return this.part("avatar-upload-straighten")
  }

  get removeBox() {
    return this.part("avatar-upload-remove")?.querySelector("input[type=checkbox]") ?? null
  }


  choose() {
    if (!this.input.disabled) this.input.click()
  }

  hold(event) {
    if (!this.announcing) event.stopPropagation()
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
    const file = [...event.dataTransfer.files].find((dropped) =>
      accepts(this.input.accept, dropped),
    )
    if (file) this.load(file)
  }

  pick(event) {
    if (this.announcing) return
    event.stopPropagation()
    const file = this.input.files[0]
    if (file) this.load(file)
    else this.setFile(this.applied)
  }

  async load(file) {
    this.message.textContent = ""
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.src = url
    try {
      await image.decode()
    } catch {
      URL.revokeObjectURL(url)
      this.setFile(file)
      this.applied = file
      this.message.textContent = this.message.dataset.unreadable
      this.announce()
      return
    }
    if (!this.element.isConnected) return URL.revokeObjectURL(url)

    if (this.pickedUrl) URL.revokeObjectURL(this.pickedUrl)
    this.pickedUrl = url
    this.picked = { image, name: file.name }
    this.photo = { width: image.naturalWidth, height: image.naturalHeight }
    this.turns = 0
    if (this.straightener) this.straightener.value = "0"
    this.crop = centred(this.photo)
    const { width, height } = placement(this.photo, this.crop)
    Object.assign(this.image.style, { width, height })
    this.image.src = url
    this.render()
    if (!isDialogOpen(this.dialog))
      this.unregister = openDialog(this.dialog, { close: () => this.cancel() })
    this.stage.focus({ preventScroll: true })
  }


  press(event) {
    if (!this.photo || (event.pointerType === "mouse" && event.button !== 0)) return
    event.preventDefault()
    this.stage.focus({ preventScroll: true })
    try {
      this.stage.setPointerCapture(event.pointerId)
    } catch {
    }
    if (!this.pointers) {
      const box = this.stage.getBoundingClientRect()
      this.pointers = new Map()
      this.box = { left: box.left, top: box.top, size: box.width }
      this.onMove = (moved) => this.move(moved)
      this.onUp = (up) => this.lift(up)
      this.stage.addEventListener("pointermove", this.onMove)
      this.stage.addEventListener("pointerup", this.onUp)
      this.stage.addEventListener("pointercancel", this.onUp)
      this.stage.toggleAttribute("data-panning", true)
    }
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }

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
    this.stage.removeEventListener("pointermove", this.onMove)
    this.stage.removeEventListener("pointerup", this.onUp)
    this.stage.removeEventListener("pointercancel", this.onUp)
    this.stage.removeAttribute("data-panning")
  }

  wheel(event) {
    if (!this.photo) return
    event.preventDefault()
    const box = this.stage.getBoundingClientRect()
    const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1
    const zoom = this.crop.zoom * Math.exp(-event.deltaY * lines * (event.ctrlKey ? 0.01 : 0.002))
    const at = {
      x: (event.clientX - box.left) / box.width,
      y: (event.clientY - box.top) / box.height,
    }
    this.crop = zoomAt(this.photo, this.crop, zoom, at)
    this.render()
  }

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
      this.turns = 0
      if (this.straightener) this.straightener.value = "0"
    } else {
      return
    }
    event.preventDefault()
    this.render()
  }

  zoom(event) {
    this.hold(event)
    if (this.photo) this.crop = zoomAt(this.photo, this.crop, Number(this.zoomSlider.value))
    this.render({ slider: false })
  }

  zoomIn() {
    if (this.photo) this.crop = zoomAt(this.photo, this.crop, this.crop.zoom * ZOOM_STEP)
    this.render()
  }

  zoomOut() {
    if (this.photo) this.crop = zoomAt(this.photo, this.crop, this.crop.zoom / ZOOM_STEP)
    this.render()
  }

  turnLeft() {
    this.turn(-1)
  }

  turnRight() {
    this.turn(1)
  }

  turn(by) {
    this.turns = ((((this.turns ?? 0) + by) % 4) + 4) % 4
    this.straighten()
  }

  straighten(event) {
    if (event) this.hold(event)
    if (!this.photo) return
    const tilt = this.straightener ? Number(this.straightener.value) : 0
    this.crop = rotate(this.photo, this.crop, (this.turns ?? 0) * 90 + tilt)
    this.render()
  }

  render({ slider = true } = {}) {
    if (!this.photo) return
    this.crop = clamp(this.photo, this.crop)
    this.image.style.transform = placement(this.photo, this.crop).transform
    if (slider) this.zoomSlider.value = String(this.crop.zoom)
  }


  async apply() {
    if (!this.photo) return
    const edge = outputSize(side(this.photo, this.crop.zoom, this.crop.rotation), this.cropSize)
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = edge
    const context = canvas.getContext("2d")
    context.imageSmoothingQuality = "high"
    context.setTransform(...matrix(this.photo, this.crop, edge))
    context.drawImage(this.picked.image, 0, 0)
    context.resetTransform()
    const blob = await encodeCanvas(canvas)
    if (!blob || !this.dialog.open) return

    const extension = { "image/webp": "webp", "image/png": "png" }[blob.type] ?? "jpg"
    const name = `${this.picked.name.replace(/\.[^.]*$/, "") || "avatar"}.${extension}`
    const file = new File([blob], name, { type: blob.type, lastModified: Date.now() })
    this.applied = file
    this.setFile(file)
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl)
    this.previewUrl = URL.createObjectURL(file)
    this.showPhoto(this.previewUrl)
    if (this.removeBox) this.removeBox.checked = false
    this.close()
    this.dispatch("change", { cancelable: false, detail: { file } })
    this.announce()
  }

  cancel() {
    this.setFile(this.applied)
    this.close()
  }

  close() {
    this.stopPress()
    this.photo = null
    closeDialog(this.dialog).then(() => {
      this.refocus()
      if (this.photo) return
      this.image.removeAttribute("src")
      if (this.pickedUrl) URL.revokeObjectURL(this.pickedUrl)
      this.pickedUrl = null
    })
  }

  remove() {
    if (!this.removeBox.checked) return
    this.applied = null
    this.setFile(null)
    if (this.original) this.showPhoto(this.original)
    else {
      this.dropPhoto()
      this.element.dataset.state = "empty"
      this.removeBox.checked = false
    }
    this.dispatch("change", { cancelable: false, detail: { file: null } })
  }

  async discard(_event, option) {
    if (this.removeConfirm) {
      const accept = option.textContent.trim()
      const options = { destructive: true, accept, anchor: this.part("avatar-upload-avatar") }
      if (!(await ask(this.removeConfirm, options))) return
    }
    this.applied = null
    this.setFile(null)
    this.removeBox.checked = Boolean(this.original)
    if (!this.original) this.dropPhoto()
    this.element.dataset.state = "empty"
    const leaving = document.querySelector("dialog[open][role=alertdialog]")
    if (leaving) leaving.addEventListener("close", () => this.refocus(), { once: true })
    else this.refocus()
    this.removeBox.dispatchEvent(new Event("input", { bubbles: true }))
    this.removeBox.dispatchEvent(new Event("change", { bubbles: true }))
    this.dispatch("change", { cancelable: false, detail: { file: null } })
  }


  color({ target }) {
    const avatar = this.avatarElement
    if (!avatar || (target.type === "radio" && !target.checked)) return
    const option = target.selectedOptions?.[0] ?? target
    avatar.style.setProperty("--lc-avatar-bg", option.dataset.lcAvatarColor || target.value)
    const ink = option.dataset.lcAvatarInk
    if (ink) avatar.style.setProperty("--lc-avatar-color", ink)
    else avatar.style.removeProperty("--lc-avatar-color")
  }

  follow(value) {
    const avatar = this.avatarElement
    if (!avatar) return
    const name = value.trim()
    const start = name ? initials(name) : this.rendered.initials
    const { detail } = this.dispatch("initials", {
      cancelable: false,
      detail: { name, initials: start },
    })
    let mark = avatar.querySelector("[data-slot=avatar-initials]")
    if (!mark) {
      mark = document.createElement("span")
      mark.dataset.slot = "avatar-initials"
      if (avatar.hasAttribute("aria-label")) mark.setAttribute("aria-hidden", "true")
      avatar.prepend(mark)
    }
    const before = mark.textContent
    mark.textContent = detail.initials ?? ""
    const label = avatar.getAttribute("aria-label")
    if (avatar.getAttribute("role") === "img") {
      const named = name || this.rendered.label
      if (named) avatar.setAttribute("aria-label", named)
    } else if (label && before && label.includes(before)) {
      avatar.setAttribute("aria-label", label.replace(before, mark.textContent))
    }
  }


  get avatarElement() {
    return this.part("avatar-upload-avatar").querySelector("[data-slot=avatar]")
  }

  get photoElement() {
    return this.avatarElement?.querySelector("[data-slot=avatar-image]")
  }

  dropPhoto() {
    this.photoElement?.remove()
    this.avatarElement?.removeAttribute("data-lc-avatar-loaded")
    this.avatarElement?.removeAttribute("data-lc-avatar-failed")
  }

  showPhoto(url) {
    let photo = this.photoElement
    if (!photo) {
      photo = document.createElement("img")
      Object.assign(photo, { alt: "", decoding: "async" })
      photo.dataset.slot = "avatar-image"
      this.avatarElement.append(photo)
    }
    photo.src = url
    this.avatarElement.toggleAttribute("data-lc-avatar-loaded", true)
    this.avatarElement.removeAttribute("data-lc-avatar-failed")
    this.element.dataset.state = "photo"
  }

  refocus() {
    const active = document.activeElement
    const shown = (element) => element?.getClientRects().length > 0
    const badge = this.part("avatar-upload-avatar").querySelector("[data-slot=avatar-upload-icon]")
    const stranded =
      !active ||
      active === document.body ||
      !shown(active) ||
      (active === this.input && badge && !shown(badge))
    if (!stranded) return
    const next = [
      this.part("avatar-upload-avatar").querySelector(
        "[data-slot=avatar-upload-menu] [aria-haspopup]",
      ),
      this.input,
    ].find((control) => shown(control) && control !== active)
    next?.focus({ preventScroll: true })
  }

  setFile(file) {
    const transfer = new DataTransfer()
    if (file) transfer.items.add(file)
    this.input.files = transfer.files
  }

  announce() {
    this.announcing = true
    try {
      this.input.dispatchEvent(new Event("input", { bubbles: true }))
      this.input.dispatchEvent(new Event("change", { bubbles: true }))
    } finally {
      this.announcing = false
    }
  }
}

function initials(name) {
  const letters = Array.from(
    new Intl.Segmenter().segment(name.trim()),
    ({ segment }) => segment,
  ).slice(0, 2)
  if (!letters.length) return "?"
  if (!LATIN.test(letters[0])) return letters[0]
  return letters
    .filter((letter, at) => at === 0 || LATIN.test(letter))
    .join("")
    .toUpperCase()
}
