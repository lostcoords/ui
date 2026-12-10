// The arithmetic of cropping a photo to a square, for lc-avatar-upload. A crop is the square of the
// photo that shows: its centre (x, y) in the photo's own pixels, and its zoom. At zoom 1 its side is
// the photo's shorter side, so the square covers as much of the photo as it can; zoom 2 shows half
// that. Every function is pure and returns a new crop that stays inside the photo.

export const MAX_ZOOM = 4

export const side = (photo, zoom) => Math.min(photo.width, photo.height) / zoom

const between = (value, low, high) => Math.min(high, Math.max(low, value))

// The whole photo's middle.
export function centred(photo) {
  return { x: photo.width / 2, y: photo.height / 2, zoom: 1 }
}

// The crop moved and zoomed as little as it takes to stay inside the photo.
export function clamp(photo, { x, y, zoom }) {
  const fitted = between(zoom, 1, MAX_ZOOM)
  const half = side(photo, fitted) / 2
  return {
    x: between(x, half, photo.width - half),
    y: between(y, half, photo.height - half),
    zoom: fitted,
  }
}

// The photo moved by dx and dy screen pixels on a stage size pixels wide: it follows the pointer,
// so the crop's centre moves the other way, in the photo's pixels.
export function pan(photo, crop, dx, dy, size) {
  const scale = side(photo, crop.zoom) / size
  return clamp(photo, { ...crop, x: crop.x - dx * scale, y: crop.y - dy * scale })
}

// The crop at zoom, holding still the point of the photo under at: where the stage is pressed, as
// fractions of its width and height ({ x: 0.5, y: 0.5 } is its middle).
export function zoomAt(photo, crop, zoom, at = { x: 0.5, y: 0.5 }) {
  const before = side(photo, crop.zoom)
  const after = side(photo, between(zoom, 1, MAX_ZOOM))
  const pinned = {
    x: crop.x - before / 2 + at.x * before,
    y: crop.y - before / 2 + at.y * before,
  }
  return clamp(photo, {
    x: pinned.x - at.x * after + after / 2,
    y: pinned.y - at.y * after + after / 2,
    zoom,
  })
}

// The square to draw from the photo: its top-left corner and its side, in the photo's pixels.
export function source(photo, crop) {
  const length = side(photo, crop.zoom)
  return { sx: crop.x - length / 2, sy: crop.y - length / 2, side: length }
}

// The photo's size on the stage at zoom 1, in percent of the stage, and the transform that shows
// the crop: scaled by its zoom from the top-left corner, then moved so the crop's corner is there.
// Percentages of the photo's own box, so the stage's size in pixels never enters it.
export function placement(photo, crop) {
  const shorter = Math.min(photo.width, photo.height)
  const { sx, sy } = source(photo, crop)
  const percent = (value) => `${Number(value.toFixed(4))}%`
  return {
    width: percent((photo.width / shorter) * 100),
    height: percent((photo.height / shorter) * 100),
    transform: `scale(${Number(crop.zoom.toFixed(4))}) translate(${percent((-sx / photo.width) * 100)}, ${percent((-sy / photo.height) * 100)})`,
  }
}

// The side of the image to upload: the crop's own pixels, no more than limit. A small photo is never
// scaled up.
export function outputSize(length, limit) {
  return Math.max(1, Math.min(limit, Math.round(length)))
}
