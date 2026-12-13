/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass } from "../attributes.ts"
import type { ToastActionPartProps, ToastProps } from "../generated/types.ts"
import { type Child, Fragment, type Html, h, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { t } from "../translate.ts"
import { alertIcon } from "./alert.tsx"
import { lcButtonTo } from "./button.tsx"
import { lcIconButton, randomId } from "./icon_button.tsx"

/** How long a toast stays, by its length: long enough to read, never long enough to be in the way. */
export const READING_TIME = { base: 2000, perCharacter: 70, min: 5000, max: 10_000 }

/** Long enough to read text, never long enough to be in the way. */
export function readingTime(text: string): number {
  const { base, perCharacter, min, max } = READING_TIME
  return Math.min(max, Math.max(min, base + perCharacter * text.length))
}

/** The builder lc_toast yields: `toast.action` puts a button or link after the message. */
export class ToastBuilder {
  renderedAction: Html | null = null
  readonly signatures = {}

  /** A button or link after the message, such as Undo. Renders nothing where it is called. */
  action = (_props?: ToastActionPartProps, content?: Child | (() => Child)): null => {
    const inner = typeof content === "function" ? content() : content
    this.renderedAction = (<span data-slot="toast-action">{inner}</span>) as Html
    return null
  }
}

/** A short message that floats over the page and leaves by itself. Render it inside lc_toast_region; the region announces it. */
export function lcToast(
  props: ToastProps = {},
  content?: Child | ((builder: ToastBuilder) => Child),
): Html {
  const { message: given, ...options } = props
  const [
    {
      tone,
      timeout: wanted,
      dismissible: closable,
      undo,
      undo_method: undoMethod,
      undo_params: undoParams,
      after_refresh: afterRefresh,
    },
    rest,
  ] = parse("toast", "lc_toast", options)
  if (wanted != null && !(Number.isInteger(wanted) && (wanted as number) >= 0))
    throw new TypeError("timeout must be a nonnegative integer")

  const builder = new ToastBuilder()
  const block = typeof content === "function" ? content(builder) : content
  const message = block != null && render(block).trim() !== "" ? block : given
  lcLabel(
    message === null ? null : message instanceof Object ? render(message as Child) : message,
    "message",
  )
  if (undo && builder.renderedAction)
    throw new TypeError("a toast has one action; drop undo: or toast.action")
  if (undoParams && !undo) throw new TypeError("undo_params: needs undo:")
  const text = render(message as Child).replace(/<[^>]*>/g, "")
  const timeout =
    wanted ?? (tone === "destructive" ? 0 : undo ? READING_TIME.max : readingTime(text))
  const dismissible = closable ?? (timeout === 0 || Boolean(undo))
  if (timeout === 0 && !dismissible)
    throw new TypeError("a toast that stays needs its close button; drop dismissible: false")

  // The region reads the hint out after the message, so a person who hears it knows to undo.
  const data = {
    slot: "toast",
    controller: "lc-toast",
    lc_toast_timeout: timeout,
    turbo_temporary: true,
    lc_toast_hint: undo ? t("lostcoords.ui.toast.undo_available") : null,
  }
  const close = dismissible
    ? lcIconButton({
        label: t("lostcoords.ui.toast.dismiss"),
        icon: "x-mark",
        size: "sm",
        data: { slot: "toast-close" },
      })
    : null
  const undoButton = undo
    ? lcButtonTo(
        {
          url: undo as string,
          method: undoMethod,
          params: undoParams,
          variant: "secondary",
          size: "sm",
          form_attributes: { data: { slot: "toast-undo" } },
        },
        t("lostcoords.ui.toast.undo"),
      )
    : null
  const action = undoButton ? (
    <span data-slot="toast-action">{undoButton}</span>
  ) : (
    builder.renderedAction
  )
  // A held toast is permanent under an id, which is how a morph that does not render it leaves it showing.
  const defaults = {
    class: [lcClass("lc-toast", tone), "lc-glass"],
    data,
    ...(afterRefresh
      ? {
          id: `lc-toast-${randomId()}`,
          "hx-preserve": true,
          data: { ...data, turbo_permanent: true },
        }
      : {}),
  }
  const toast = (
    <div {...attributes(defaults, rest)}>
      {alertIcon(tone)}
      <span data-slot="toast-message">{message as Child}</span>
      {action}
      {close}
    </div>
  )
  return afterRefresh ? <template data-lc-toast-hold="">{toast}</template> : toast
}
