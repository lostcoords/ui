
export const MAX_ZOOM = 4

const between = (value, low, high) => Math.min(high, Math.max(low, value))
const radians = (rotation = 0) => (rotation * Math.PI) / 180

const spread = (rotation) =>
  Math.abs(Math.cos(radians(rotation))) + Math.abs(Math.sin(radians(rotation)))

const unturn = (rotation, dx, dy) => {
  const cos = Math.cos(radians(rotation))
  const sin = Math.sin(radians(rotation))
  return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos }
}

export const side = (photo, zoom, rotation = 0) =>
  Math.min(photo.width, photo.height) / (zoom * spread(rotation))

export function centred(photo) {
  return { x: photo.width / 2, y: photo.height / 2, zoom: 1 }
}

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

export function pan(photo, crop, dx, dy, size) {
  const scale = side(photo, crop.zoom, crop.rotation) / size
  const moved = unturn(crop.rotation, dx * scale, dy * scale)
  return clamp(photo, { ...crop, x: crop.x - moved.x, y: crop.y - moved.y })
}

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

export function rotate(photo, crop, rotation) {
  return clamp(photo, { ...crop, rotation })
}

export function source(photo, crop) {
  const length = side(photo, crop.zoom, crop.rotation)
  return { sx: crop.x - length / 2, sy: crop.y - length / 2, side: length }
}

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

export function outputSize(length, limit) {
  return Math.max(1, Math.min(limit, Math.round(length)))
}
