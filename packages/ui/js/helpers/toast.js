// The toasts a script shows. `lc:toast` on the document, or showToast, takes { message, tone,
// timeout }: text only, set with textContent, never HTML, and no target key (htmx reads that key of
// an HX-Trigger detail as the element to fire on). The toast is a copy of the region's base toast
// for the tone, which lc_toast_region renders on every page in <template data-lc-toast-bases>, so
// its text and icons stay server-side. The kit's request toasts (helpers/requests) come from the
// same bases through makeToast.
export const BASES = '[data-slot="toast-region"] > template[data-lc-toast-bases]'

// A copy of the base toast with its message and timeout; a toast that goes by itself has no close
// button.
export function makeToast(base, message, timeout) {
  const toast = base.cloneNode(true)
  toast.dataset.lcToastTimeout = timeout
  toast.querySelector('[data-slot="toast-message"]').textContent = message
  if (timeout !== 0) toast.querySelector('[data-slot="toast-close"]')?.remove()
  return toast
}

// Shows a toast in the page's region; returns whether it showed. With no region it warns and does
// nothing: a page that fires lc:toast has to render lc_toast_region.
export function showToast(detail) {
  const { message, tone = "default", timeout } = detail ?? {}
  const template = document.querySelector(BASES)
  if (!template) {
    console.warn("lc:toast: the page has no lc_toast_region, so there is nowhere to show the toast")
    return false
  }
  const base = template.content.querySelector(`[data-lc-toast-base="${CSS.escape(String(tone))}"]`)
  if (typeof message !== "string" || !message.trim() || !base) {
    console.warn("lc:toast: needs a message (text) and a tone of the kit's, got", { message, tone })
    return false
  }
  const toast = makeToast(base, message, timeoutFor(template, base, message, timeout))
  toast.querySelector('[data-slot="toast-action"]')?.remove()
  template.parentElement.append(toast)
  return true
}

// What the server's helper does: until closed for a destructive toast, else the time to read it.
function timeoutFor(template, base, message, timeout) {
  if (Number.isInteger(timeout) && timeout >= 0) return timeout
  if (base.dataset.lcToastBase === "destructive") return 0
  const [start, perCharacter, min, max] = template.dataset.lcToastReading.split(" ").map(Number)
  return Math.min(max, Math.max(min, start + perCharacter * message.length))
}
