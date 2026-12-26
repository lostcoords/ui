import { dialogReviews, isDialogOpen, openDialog } from "lostcoords/ui/helpers/dialog"
import { isDisabled } from "lostcoords/ui/helpers/disabled"
import { focusOnReturn } from "lostcoords/ui/helpers/focus"
import { host } from "lostcoords/ui/helpers/host"
import { motionToken, prefersReducedMotion } from "lostcoords/ui/helpers/viewport"

// One document listener opens any dialog by id, changes its review step or asks its registered
// close handler to dismiss it. A data-lc-dialog-close="render" marker arriving from the server
// instead closes the dialog outright and removes itself.
export function delegateDialogs() {
  document.addEventListener("click", pressed)
  document.addEventListener("lc:arrive", ({ detail: { kind } }) => {
    if (kind === "stream" || kind === "frame") closeRendered()
  })
}

function closeRendered() {
  for (const marker of document.querySelectorAll('dialog [data-lc-dialog-close="render"]')) {
    const dialog = marker.closest("dialog")
    marker.remove()
    if (dialog.open) dialog.close()
  }
}

function pressed(event) {
  if (event.defaultPrevented) return
  const opener = event.target.closest?.("[data-lc-dialog-open]")
  const closer = event.target.closest?.("[data-lc-dialog-close]:not(form)")
  if (opener) {
    const dialog = document.getElementById(opener.getAttribute("data-lc-dialog-open"))
    if (!(dialog instanceof HTMLDialogElement) || isDisabled(opener)) return
    event.preventDefault()
    if (!isDialogOpen(dialog)) loadFrames(dialog)
    openDialog(dialog, { anchor: contextAnchor(dialog, opener) })
  } else if (closer && !isDisabled(closer)) {
    requestClose(closer.closest("dialog"))
  } else {
    const button = event.target.closest?.("[data-lc-dialog-review], [data-lc-dialog-back]")
    const dialog = button?.closest("dialog")
    if (!dialog || !isDialogOpen(dialog) || isDisabled(button)) return
    event.preventDefault()
    if (button.hasAttribute("data-lc-dialog-review")) review(dialog, button, event.detail > 0)
    else dialogReviews.get(dialog)?.back()
  }
}

// Only this dialog's marked regions change. Keep its draft, shared facts and opener in place.
function review(dialog, trigger, pointer) {
  if (dialogReviews.has(dialog)) return
  const own = (selector) =>
    [...dialog.querySelectorAll(selector)].filter((part) => part.closest("dialog") === dialog)
  const parts = own("[data-lc-dialog-step]")
  if (!parts.some((part) => part.dataset.lcDialogStep === "review")) return

  const changed = (step) =>
    dialog.dispatchEvent(new CustomEvent("lc-dialog:step", { bubbles: true, detail: { step } }))
  const release = parts.map((part) => {
    part.hidden = part.dataset.lcDialogStep === "details"
    return host.keep(part, ["hidden"])
  })
  const target = own("[data-lc-dialog-focus]")[0] ?? own("[data-lc-dialog-back]")[0] ?? dialog
  if (pointer) release.push(guardReview(dialog, parts, target))
  const entrance = pointer ? revealHeading(target) : null
  const reset = () => {
    entrance?.cancel()
    dialogReviews.delete(dialog)
    for (const stop of release) stop()
    for (const part of parts) part.hidden = part.dataset.lcDialogStep === "review"
  }
  const back = () => {
    reset()
    focusOnReturn(trigger)
    changed("details")
  }
  dialogReviews.set(dialog, { reset, back })
  target.focus()
  changed("review")
}

// A double click can land on Review then Send. Ignore the rest of the opening gesture
// on newly revealed controls. The next independent click retires this guard.
function guardReview(dialog, parts, target) {
  const stop = () => dialog.removeEventListener("click", guard, true)
  function guard(event) {
    if (event.detail < 2) return stop()
    if (!parts.some((part) => !part.hidden && part.contains(event.target))) return
    event.preventDefault()
    event.stopImmediatePropagation()
    target.focus()
  }
  dialog.addEventListener("click", guard, true)
  return stop
}

function revealHeading(target) {
  if (!target.matches("h1,h2,h3,h4,h5,h6,[role=heading]") || prefersReducedMotion()) return
  const duration = motionToken("--lc-duration-enter-sm", target)
  if (!duration) return
  return target.animate(
    { opacity: [0, 1], translate: ["0 4px", "none"] },
    { duration, easing: motionToken("--lc-ease-decelerate", target) },
  )
}

// A form with data-lc-dialog-close closes its dialog once the host says the server took it
// (hosts/turbo/dialog_openers).
export function submitted(form, success) {
  if (success && form.matches("form[data-lc-dialog-close]")) form.closest("dialog")?.close()
}

// lc-sheet's requestClose plays the exit; a dialog of the page's own may predate the method.
function requestClose(dialog) {
  if (!dialog?.open) return
  if (dialog.requestClose) return dialog.requestClose()
  if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close()
}

// Anchor beside the opener, falling back to its dialog trigger for a disappearing menu item.
export function contextAnchor(dialog, opener) {
  if (!dialog.hasAttribute("data-lc-dialog-context")) return null
  const placeable = (element) =>
    element.getClientRects().length > 0 &&
    !element.closest('[data-slot="menu"], [data-slot="popover"]')
  if (opener && placeable(opener)) return opener
  const id = CSS.escape(dialog.id)
  const own = document.querySelectorAll(`[data-lc-dialog-open="${id}"][aria-controls="${id}"]`)
  return [...own].find(placeable) ?? null
}

// From its first address each time, even after a link inside it moved it on.
function loadFrames(dialog) {
  for (const frame of dialog.querySelectorAll("turbo-frame[data-lc-dialog-src]")) {
    const url = new URL(frame.dataset.lcDialogSrc, document.baseURI).href
    if (frame.src && new URL(frame.src, document.baseURI).href === url) frame.reload()
    else frame.src = url
  }
}
