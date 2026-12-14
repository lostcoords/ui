import { onFormReset } from "lostcoords/ui/helpers/form_reset"

// A stream may replace the picker without disconnecting its controller.
export function onPickerReset(controller, reset) {
  onFormReset(controller, () => controller.input, reset)
  let input = controller.input
  if (input === controller.element) return
  const observer = new MutationObserver(() => {
    const next = controller.input
    if (next === input) return
    input = next
    reset()
  })
  observer.observe(controller.element, { childList: true, subtree: true })
  controller.abort.signal.addEventListener("abort", () => observer.disconnect(), { once: true })
}

// Whether a file input's accept list takes the file: an extension, a type or a type family.
// lc-file-drop and lc-avatar-upload filter what is dropped on them with it, as the file dialog does.
export function accepts(accept, file) {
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

// Whether a drag carries files, as opposed to text or a link.
export const carriesFiles = (event) => Boolean(event.dataTransfer?.types.includes("Files"))

// Whether any pixel of a 2D canvas is not fully opaque.
export function hasAlpha(canvas) {
  const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height)
  for (let at = 3; at < data.length; at += 4) if (data[at] !== 255) return true
  return false
}

// A canvas's image as a blob: WebP where the browser encodes it, or else a JPEG, which is a tenth
// of the PNG Safari answers with, unless the canvas has transparent pixels, which a JPEG would lose.
export async function encodeCanvas(canvas, { webp = true, quality = 0.9 } = {}) {
  const encode = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, quality))
  let blob = webp ? await encode("image/webp") : null
  if (blob?.type !== "image/webp") {
    blob = hasAlpha(canvas) ? await encode("image/png") : await encode("image/jpeg")
  }
  return blob
}

// A picture drawn again no larger than edge on its longest side, as a JPEG, or a PNG when it has
// transparent pixels. The canvas writes none of the camera's EXIF (position, device) back. A GIF
// or an SVG, a file that isn't an image and one the browser can't open give null: they go as they
// are.
export async function shrink(file, edge) {
  if (!/^image\/(jpeg|png|webp|avif|heic|heif|bmp)$/.test(file.type)) return null
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
    const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await encodeCanvas(canvas, { webp: false, quality: 0.85 })
    if (!blob) return null
    const extension = blob.type === "image/png" ? "png" : "jpg"
    const name = `${file.name.replace(/\.[^.]*$/, "") || "photo"}.${extension}`
    return new File([blob], name, { type: blob.type, lastModified: file.lastModified })
  } catch {
    return null
  }
}

// A number in the page's language (<html lang>), not the browser's: a German page on an English
// browser writes 2,4. A lang that is no language tag, such as en_US, formats in the browser's.
function number(value, maximumFractionDigits) {
  const options = { maximumFractionDigits }
  try {
    return new Intl.NumberFormat(document.documentElement.lang || undefined, options).format(value)
  } catch {
    return new Intl.NumberFormat(undefined, options).format(value)
  }
}

// A size in the reader's units: 640 KB, 2.4 MB.
export function formatSize(bytes) {
  const megabytes = bytes / (1024 * 1024)
  if (megabytes < 1) return `${number(bytes / 1024, 0)} KB`
  return `${number(megabytes, megabytes < 10 ? 1 : 0)} MB`
}
