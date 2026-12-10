// The arithmetic of cropping a photo to a square, for lc-avatar-upload. A crop is the square of the
// photo that shows: its centre (x, y) in the photo's own pixels, its zoom, and its rotation, the
// degrees the photo turns clockwise on the stage (0 when absent). At zoom 1 its side is the longest
// a square turned by the rotation can have and still lie inside the photo; zoom 2 shows half that.
// The square must stay inside the photo, so a straightened photo shows a little less of itself.
// Every function is pure and returns a new crop that stays inside the photo.

export const MAX_ZOOM = 4

const between = (value, low, high) => Math.min(high, Math.max(low, value))
const radians = (rotation = 0) => (rotation * Math.PI) / 180

// How much wider than its side a square turned by rotation is, upright: 1 for quarter turns, √2 at 45°.
const spread = (rotation) =>
  Math.abs(Math.cos(radians(rotation))) + Math.abs(Math.sin(radians(rotation)))

// The photo's pixels a vector on the stage covers, the stage turned back by rotation.
const unturn = (rotation, dx, dy) => {
  const cos = Math.cos(radians(rotation))
  const sin = Math.sin(radians(rotation))
  return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos }
}

export const side = (photo, zoom, rotation = 0) =>
  Math.min(photo.width, photo.height) / (zoom * spread(rotation))

// The whole photo's middle, upright.
export function centred(photo) {
  return { x: photo.width / 2, y: photo.height / 2, zoom: 1 }
}

// The crop moved and zoomed as little as it takes to stay inside the photo.
export function clamp(photo, crop) {
  const zoom = between(crop.zoom, 1, MAX_ZOOM)
  const half = (side(photo, zoom, crop.rotation) * spread(crop.rotation)) / 2
  return {
    ...crop,
    x: between(crop.x, half, photo.width - half),
    y: between(crop.y, half, photo.height - half),
    zoom,
  }
}

// The photo moved by dx and dy screen pixels on a stage size pixels wide: it follows the pointer,
// so the crop's centre moves the other way, in the photo's pixels.
export function pan(photo, crop, dx, dy, size) {
  const scale = side(photo, crop.zoom, crop.rotation) / size
  const moved = unturn(crop.rotation, dx * scale, dy * scale)
  return clamp(photo, { ...crop, x: crop.x - moved.x, y: crop.y - moved.y })
}

// The crop at zoom, holding still the point of the photo under at: where the stage is pressed, as
// fractions of its width and height ({ x: 0.5, y: 0.5 } is its middle).
export function zoomAt(photo, crop, zoom, at = { x: 0.5, y: 0.5 }) {
  const before = side(photo, crop.zoom, crop.rotation)
  const after = side(photo, between(zoom, 1, MAX_ZOOM), crop.rotation)
  const moved = unturn(
    crop.rotation,
    (at.x - 0.5) * (before - after),
    (at.y - 0.5) * (before - after),
  )
  return clamp(photo, { ...crop, x: crop.x + moved.x, y: crop.y + moved.y, zoom })
}

// The crop turned to rotation degrees about its centre, at the same zoom.
export function rotate(photo, crop, rotation) {
  return clamp(photo, { ...crop, rotation })
}

// The upright square to draw from the photo: its top-left corner and its side, in the photo's pixels.
export function source(photo, crop) {
  const length = side(photo, crop.zoom, crop.rotation)
  return { sx: crop.x - length / 2, sy: crop.y - length / 2, side: length }
}

// The canvas transform [a, b, c, d, e, f] that draws the photo at its own size so the crop fills a
// square edge pixels wide: context.setTransform(...matrix), then drawImage(photo, 0, 0).
export function matrix(photo, crop, edge) {
  const scale = edge / side(photo, crop.zoom, crop.rotation)
  const cos = Math.cos(radians(crop.rotation)) * scale
  const sin = Math.sin(radians(crop.rotation)) * scale
  return [
    cos,
    sin,
    -sin,
    cos,
    edge / 2 - cos * crop.x + sin * crop.y,
    edge / 2 - sin * crop.x - cos * crop.y,
  ]
}

// The photo's size on the stage at zoom 1, in percent of the stage, and the transform that shows
// the crop: the crop's centre moved to the photo's top-left corner, scaled and turned there, then
// moved to the stage's middle. Percentages of the photo's own box, so the stage's size in pixels
// never enters it.
export function placement(photo, crop) {
  const shorter = Math.min(photo.width, photo.height)
  const round = (value) => Number(value.toFixed(4))
  const percent = (value) => `${round(value)}%`
  const middle = `translate(${percent((shorter / photo.width) * 50)}, ${percent((shorter / photo.height) * 50)})`
  const turn = crop.rotation ? ` rotate(${round(crop.rotation)}deg)` : ""
  const scale = `scale(${round(shorter / side(photo, crop.zoom, crop.rotation))})`
  const corner = `translate(${percent((-crop.x / photo.width) * 100)}, ${percent((-crop.y / photo.height) * 100)})`
  return {
    width: percent((photo.width / shorter) * 100),
    height: percent((photo.height / shorter) * 100),
    transform: `${middle}${turn} ${scale} ${corner}`,
  }
}

// The side of the image to upload: the crop's own pixels, no more than limit. A small photo is never
// scaled up.
export function outputSize(length, limit) {
  return Math.max(1, Math.min(limit, Math.round(length)))
}
