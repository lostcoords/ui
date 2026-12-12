export const BASES = '[data-slot="toast-region"] > template[data-lc-toast-bases]'

export function makeToast(base, message, timeout) {
  const toast = base.cloneNode(true)
  toast.dataset.lcToastTimeout = timeout
  toast.querySelector('[data-slot="toast-message"]').textContent = message
  if (timeout !== 0) toast.querySelector('[data-slot="toast-close"]')?.remove()
  return toast
}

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

function timeoutFor(template, base, message, timeout) {
  if (Number.isInteger(timeout) && timeout >= 0) return timeout
  if (base.dataset.lcToastBase === "destructive") return 0
  const [start, perCharacter, min, max] = template.dataset.lcToastReading.split(" ").map(Number)
  return Math.min(max, Math.max(min, start + perCharacter * message.length))
}
