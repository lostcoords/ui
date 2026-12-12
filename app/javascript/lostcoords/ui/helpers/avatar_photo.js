// What an avatar shows while its photo loads. lc_avatar draws the initials and the colour first and
// the photo over them; once the photo has loaded the avatar gets data-lc-avatar-loaded, which
// paints the page's fill under it and stops the initials and the colour from showing through a
// transparent photo, and if it fails to load, data-lc-avatar-failed, which hides the photo and
// leaves the initials. One listener on the document serves every avatar, and the page's own avatars
// are checked as this starts and after each Turbo render, for a photo that loaded before it did.
// `import "lostcoords/ui"` loads this once the page has an avatar photo; calling it again does
// nothing.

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
  addEventListener("turbo:render", settle)
  addEventListener("turbo:frame-render", settle)
  settle()
}

function settlePhoto(photo) {
  const avatar = photo.parentElement
  if (!photo.complete || !photo.currentSrc || !avatar) return
  const loaded = photo.naturalWidth > 0
  avatar.toggleAttribute("data-lc-avatar-loaded", loaded)
  avatar.toggleAttribute("data-lc-avatar-failed", !loaded)
}
