/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass } from "../attributes.ts"
import type { LcToastActionProps, LcToastProps } from "../generated/types.ts"
import { type Child, Fragment, type Html, h, nothing, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, lcLabel, part, scoped } from "../support.tsx"
import { t } from "../translate.ts"
import { alertIcon } from "./alert.tsx"
import { LcButtonTo } from "./button.tsx"
import { LcIconButton, randomId } from "./icon_button.tsx"

/** How long a toast stays, by its length: long enough to read, never long enough to be in the way. */
export const READING_TIME = { base: 2000, perCharacter: 70, min: 5000, max: 10_000 }

/** Long enough to read text, never long enough to be in the way. */
export function readingTime(text: string): number {
  const { base, perCharacter, min, max } = READING_TIME
  return Math.min(max, Math.max(min, base + perCharacter * text.length))
}

/** What LcToast collects: `<LcToast.Action>` puts a button or link after the message. */
class ToastParts {
  renderedAction: Html | null = null

  /** A button or link after the message, such as Undo. Renders nothing where it is used. */
  Action = ({ children, ...props }: LcToastActionProps): Html => {
    const [, rest] = parse("toast", "Action", props)
    this.renderedAction = (
      <span {...attributes({ data: { slot: "toast-action" } }, rest)}>{children}</span>
    ) as Html
    return nothing
  }
}

/** A short message that floats over the page and leaves by itself. Its text is the message; an Action follows it. */
function Toast({ children, ...options }: LcToastProps): Html {
  const [
    { tone, timeout: wanted, dismissible: closable, undo, undoMethod, undoParams, afterRefresh },
    rest,
  ] = parse("toast", "LcToast", options)
  if (wanted != null && !(Number.isInteger(wanted) && (wanted as number) >= 0))
    throw new TypeError("LcToast: timeout must be a nonnegative integer")

  const builder = new ToastParts()
  const { content } = collect(children, "LcToast", { Action: builder.Action })
  const message = render(content).trim() !== "" ? content : null
  lcLabel(message === null ? null : render(message), "message")
  if (undo && builder.renderedAction)
    throw new TypeError("LcToast has one action: drop undo or <LcToast.Action>")
  if (undoParams && !undo) throw new TypeError("LcToast: undoParams needs undo")
  // As Rails' strip_tags reads it: the tags gone, & < > still escaped, quotes as themselves.
  const text = render(message)
    .replace(/<[^>]*>/g, "")
    .replace(/&(quot|#39);/g, "'")
  const timeout =
    wanted ?? (tone === "destructive" ? 0 : undo ? READING_TIME.max : readingTime(text))
  const dismissible = closable ?? (timeout === 0 || Boolean(undo))
  if (timeout === 0 && !dismissible)
    throw new TypeError(
      "LcToast: a toast that stays needs its close button; drop dismissible={false}",
    )

  // The region reads the hint out after the message, so a person who hears it knows to undo.
  const data = {
    slot: "toast",
    controller: "lc-toast",
    lc_toast_timeout: timeout,
    turbo_temporary: true,
    lc_toast_hint: undo ? t("lostcoords.ui.toast.undo_available") : null,
  }
  const close = dismissible ? (
    <LcIconButton
      label={t("lostcoords.ui.toast.dismiss")}
      icon="x-mark"
      size="sm"
      data={{ slot: "toast-close" }}
    />
  ) : null
  const undoButton = undo ? (
    <LcButtonTo
      url={undo}
      method={undoMethod}
      params={undoParams}
      variant="secondary"
      size="sm"
      formAttributes={{ data: { slot: "toast-undo" } }}
    >
      {t("lostcoords.ui.toast.undo")}
    </LcButtonTo>
  ) : null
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
      <span data-slot="toast-message">{message}</span>
      {action}
      {close}
    </div>
  )
  return afterRefresh ? <template data-lc-toast-hold="">{toast}</template> : toast
}

export const LcToast = Object.assign(scoped(Toast), {
  Action: part<LcToastActionProps>("LcToast", "Action"),
})
