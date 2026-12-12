
const PHOTO = "img[data-slot=avatar-image]"
let delegated = false

export function delegateAvatarPhotos() {
  if (delegated) return
  delegated = true
  const settle = () => {
    for (const photo of document.querySelectorAll(PHOTO)) settlePhoto(photo)
  }
  for (const type of ["load", "error"]) {
    document.addEventListener(
      type,
      ({ target }) => target.matches?.(PHOTO) && settlePhoto(target),
      true,
    )
  }
  document.addEventListener("lc:arrive", settle)
  settle()
}

function settlePhoto(photo) {
  const avatar = photo.parentElement
  if (!photo.complete || !photo.currentSrc || !avatar) return
  const loaded = photo.naturalWidth > 0
  avatar.toggleAttribute("data-lc-avatar-loaded", loaded)
  avatar.toggleAttribute("data-lc-avatar-failed", !loaded)
}
