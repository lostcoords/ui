// The server side of the kit's htmx host (any server that speaks htmx): the detail of the lc:toast event, the attributes that open and
// close a dialog, and a toast sent beside a response's main content.
import { specs } from "./generated/specs.ts"
import { type Html, raw } from "./jsx.ts"

export const TOAST_EVENT = "lc:toast"
/** The id of the toast region the layout renders once (LcToastRegion). */
export const TOAST_REGION_ID = "lc-toasts"
/** The tones LcToast takes, from the kit's spec (spec/components/toast.yml). */
const TONES = specs.toast?.takers.LcToast?.options.find((option) => option.name === "tone")
  ?.values as readonly ToastTone[]

export type ToastTone = "default" | "primary" | "success" | "warning" | "destructive"
/** The detail of lc:toast: text only, with no `target` key, which htmx would read. */
export type ToastEvent = { message: string; tone: ToastTone; timeout?: number }

/**
 * The detail for `ctx.htmx.trigger("lc:toast", toastEvent({ message }))`, or an `HX-Trigger` header.
 * @param {{ message: string, tone?: ToastTone, timeout?: number }} props
 * @returns {ToastEvent}
 */
export function toastEvent(props: {
  message: string
  tone?: ToastTone
  timeout?: number
}): ToastEvent {
  const { message, tone = "default", timeout } = props
  if (typeof message !== "string" || message.trim() === "")
    throw new TypeError("A toast event needs a message")
  if (!TONES.includes(tone)) throw new TypeError(`tone: ${tone} is not one of ${TONES.join(", ")}`)
  if (timeout !== undefined && !(Number.isFinite(timeout) && timeout >= 0))
    throw new TypeError("timeout: is milliseconds, 0 or more")
  return timeout === undefined ? { message, tone } : { message, tone, timeout }
}

/**
 * The attributes that make a `<button>` open the dialog with this id, from anywhere on the page.
 * @param {string} id The dialog's id.
 * @returns {{ type: "button", "aria-haspopup": "dialog", "aria-controls": string, "data-lc-dialog-open": string }}
 */
export function opensDialog(id: string) {
  if (typeof id !== "string" || id === "") throw new TypeError("Dialog id must not be blank")
  return {
    type: "button",
    "aria-haspopup": "dialog",
    "aria-controls": id,
    "data-lc-dialog-open": id,
  } as const
}

/**
 * The attributes that make a `<button>` inside a dialog close it, as Escape does.
 * @returns {{ type: "button", "data-lc-dialog-close": "" }}
 */
export function closesDialog() {
  return { type: "button", "data-lc-dialog-close": "" } as const
}

/**
 * A toast to send beside a response's main fragment: htmx moves it into the region by `hx-swap-oob`.
 * @param {Html} toast An LcToast.
 * @returns {Html}
 */
export function toastOob(toast: Html): Html {
  return raw(`<div hx-swap-oob="beforeend:#${TOAST_REGION_ID}">${toast.value}</div>`)
}
