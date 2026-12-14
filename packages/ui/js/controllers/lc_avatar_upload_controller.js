import { ask } from "lostcoords/ui/helpers/confirm"
import { LcController } from "lostcoords/ui/helpers/controller"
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
} from "lostcoords/ui/helpers/crop"
import { closeDialog, isDialogOpen, openDialog } from "lostcoords/ui/helpers/dialog"
import { accepts, carriesFiles, encodeCanvas, onPickerReset } from "lostcoords/ui/helpers/files"

// A press of an arrow key moves the photo by this share of what shows; with Shift, five times as far.
const NUDGE = 0.02
const ZOOM_STEP = 1.1
// A Latin letter with its accents, as one grapheme.
const LATIN = /^\p{Script=Latin}\p{M}*$/u

// lc_avatar_upload. A picked or dropped image opens the crop dialog; Use photo draws the crop to a
// canvas and puts that image in the file input in place of the picked file, so the form, and Active
// Storage's direct upload, send a small square image. The browser draws the photo with its EXIF
// orientation applied, and the canvas writes none of the EXIF data back, a place included. Cancel
// puts back the file the input held before. The photo on the stage moves by transform only.
//
// The pick's own input and change events stop at the input, and so do the sliders': the form hears
// a change only when the input holds a crop, so a form that saves on change saves the crop.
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
  }

  // A reset or another pick retires both a pending decode and a crop being encoded.
  revision = 0

  setup() {
    // Chromium can miss wheel input on the top layer if only an ancestor listens.
    this.listen(this.stage, "wheel", (event) => this.wheel(event), { passive: false })
    onPickerReset(this, () => this.reset())
    if (!this.initialsFrom) return
    // What a blank name field goes back to: the initials and name the avatar was rendered with.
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
    this.revision++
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

  // The Remove photo checkbox, in the actions' toggle or the badge's menu's hidden span.
  get removeBox() {
    return this.part("avatar-upload-remove")?.querySelector("input[type=checkbox]") ?? null
  }

  // ── Picking ──────────────────────────────────────────────────────────────

  // The button, menu item or link that opens the file picker.
  choose() {
    if (!this.input.disabled) this.input.click()
  }

  // Keeps an event of the crop's own controls from the form.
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
    const revision = ++this.revision
    this.message.textContent = ""
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.src = url
    let readable = true
    try {
      await image.decode()
    } catch {
      readable = false
    }
    if (revision !== this.revision || !this.element.isConnected) return URL.revokeObjectURL(url)
    if (!readable) {
      // A photo this browser can't draw, such as HEIC outside Safari, goes up as it was picked and
      // the server decides what to do with it.
      URL.revokeObjectURL(url)
      this.setFile(file)
      this.applied = file
      this.message.textContent = this.message.dataset.unreadable
      this.announce()
      return
    }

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

  // ── The crop ─────────────────────────────────────────────────────────────

  press(event) {
    if (!this.photo || (event.pointerType === "mouse" && event.button !== 0)) return
    event.preventDefault()
    this.stage.focus({ preventScroll: true })
    try {
      this.stage.setPointerCapture(event.pointerId)
    } catch {
      // A pointer the browser no longer tracks has nothing to capture.
    }
    if (!this.pointers) {
      // The stage's box, read once per gesture, before it writes anything.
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
    this.stage.removeEventListener("pointermove", this.onMove)
    this.stage.removeEventListener("pointerup", this.onUp)
    this.stage.removeEventListener("pointercancel", this.onUp)
    this.stage.removeAttribute("data-panning")
  }

  // A wheel, or a trackpad's pinch (which arrives as a wheel with ctrlKey), zooms about the pointer.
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

  // The arrow keys move the photo as a drag would, + and − zoom, 0 shows the whole photo upright.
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

  // A quarter turn either way, for a photo taken sideways; the slider straightens a crooked one.
  // The two add up.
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

  // ── Finishing ────────────────────────────────────────────────────────────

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
    // Safari encodes no WebP: an opaque crop goes up as a JPEG, a transparent one as a PNG.
    const revision = this.revision
    const blob = await encodeCanvas(canvas)
    if (!blob || revision !== this.revision || !isDialogOpen(this.dialog)) return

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

  // Cancel, the ✕, Escape and Back: the input holds what it held before the pick.
  cancel() {
    this.setFile(this.applied)
    this.close()
  }

  close() {
    this.stopPress()
    this.photo = null
    this.picked = null
    closeDialog(this.dialog).then(() => {
      this.refocus()
      if (this.photo) return
      this.image.removeAttribute("src")
      if (this.pickedUrl) URL.revokeObjectURL(this.pickedUrl)
      this.pickedUrl = null
    })
  }

  // Native reset empties the input. Forget the crop too, so Cancel on the next
  // pick cannot put it back. Removing a photo also discards the unsent crop.
  reset() {
    this.revision++
    if (this.photo) this.close()
    this.applied = null
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl)
    this.previewUrl = null
    this.message.textContent = ""
    if (this.original) this.showPhoto(this.original)
    else {
      this.dropPhoto()
      this.element.dataset.state = "empty"
    }
  }

  // The stylesheet hides the original while Remove photo is checked.
  remove() {
    if (!this.removeBox.checked) return
    this.input.value = ""
    this.reset()
    if (!this.original) this.removeBox.checked = false
    this.dispatch("change", { cancelable: false, detail: { file: null } })
  }

  // The badge menu's Remove: after remove_confirm:'s question, if any, the photo goes and the badge
  // picks a new one. The checkbox's change tells the form.
  async discard(_event, option) {
    if (this.removeConfirm) {
      const revision = this.revision
      const accept = option.textContent.trim()
      const options = { destructive: true, accept, anchor: this.part("avatar-upload-avatar") }
      if (!(await ask(this.removeConfirm, options)) || revision !== this.revision) return
    }
    this.input.value = ""
    this.reset()
    this.removeBox.checked = Boolean(this.original)
    this.element.dataset.state = "empty"
    // A confirm dialog still sliding out hands focus back as it closes: move it after that.
    const leaving = document.querySelector("dialog[open][role=alertdialog]")
    if (leaving) leaving.addEventListener("close", () => this.refocus(), { once: true })
    else this.refocus()
    this.removeBox.dispatchEvent(new Event("input", { bubbles: true }))
    this.removeBox.dispatchEvent(new Event("change", { bubbles: true }))
    this.dispatch("change", { cancelable: false, detail: { file: null } })
  }

  // ── Without a photo ──────────────────────────────────────────────────────

  // A swatch's colour fills the avatar: its data-lc-avatar-color, or its value, with the ink of its
  // data-lc-avatar-ink.
  color({ target }) {
    const avatar = this.avatarElement
    if (!avatar || (target.type === "radio" && !target.checked)) return
    const option = target.selectedOptions?.[0] ?? target
    avatar.style.setProperty("--lc-avatar-bg", option.dataset.lcAvatarColor || target.value)
    const ink = option.dataset.lcAvatarInk
    if (ink) avatar.style.setProperty("--lc-avatar-color", ink)
    else avatar.style.removeProperty("--lc-avatar-color")
  }

  // The initials follow the name as it is typed; a listener to lc-avatar-upload:initials may set
  // detail.initials to the app's own. The avatar's name follows too: the person's name on an image,
  // and on a control named after its initials ("AR, avatar colour"), the new initials. A blank
  // field gives back the initials and name it was rendered with.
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

  // ── The avatar ───────────────────────────────────────────────────────────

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
    // A photo made here is decoded already, and this page may not have loaded helpers/avatar_photo.
    this.avatarElement.toggleAttribute("data-lc-avatar-loaded", true)
    this.avatarElement.removeAttribute("data-lc-avatar-failed")
    this.element.dataset.state = "photo"
  }

  // Focus that came back to a control the new state hides goes to the one that took its place:
  // the badge menu's button once there is a photo, the file input (its badge shows the ring) once
  // there isn't.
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

  // The input and change a pick would fire, now that the input holds what goes with the form.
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

// The initials lc_avatar gives a name: its first two Latin letters in capitals, its first character
// where it starts with another script or a symbol, or ? for no name.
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
