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

export const carriesFiles = (event) => Boolean(event.dataTransfer?.types.includes("Files"))

export function hasAlpha(canvas) {
  const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height)
  for (let at = 3; at < data.length; at += 4) if (data[at] !== 255) return true
  return false
}

export async function encodeCanvas(canvas, { webp = true, quality = 0.9 } = {}) {
  const encode = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, quality))
  let blob = webp ? await encode("image/webp") : null
  if (blob?.type !== "image/webp") {
    blob = hasAlpha(canvas) ? await encode("image/png") : await encode("image/jpeg")
  }
  return blob
}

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

export function formatSize(bytes) {
  const megabytes = bytes / (1024 * 1024)
  if (megabytes < 1) {
    return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(bytes / 1024)} KB`
  }
  const digits = megabytes < 10 ? 1 : 0
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }).format(megabytes)} MB`
}
