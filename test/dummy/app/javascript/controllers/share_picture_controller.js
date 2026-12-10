import { Controller } from "@hotwired/stimulus"

// Draws a picture on the page as soon as it connects, as an app makes the picture of a result
// before anyone presses Share: the share sheet only opens while the press still counts, so nothing
// can be awaited then. lc-copy:before-share adds it to what the button shares.
export default class extends Controller {
  static values = { text: String }

  connect() {
    const canvas = document.createElement("canvas")
    canvas.width = 480
    canvas.height = 270
    const context = canvas.getContext("2d")
    context.fillStyle = "#c9d8c5"
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = "#1f3324"
    context.font = "600 32px system-ui, sans-serif"
    context.textAlign = "center"
    context.fillText(this.textValue, canvas.width / 2, canvas.height / 2)
    canvas.toBlob((blob) => {
      if (blob) this.picture = new File([blob], "result.png", { type: "image/png" })
    }, "image/png")
  }

  attach(event) {
    if (this.picture) event.detail.data.files = [this.picture]
  }
}
