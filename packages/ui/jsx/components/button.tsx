/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, flat, lcClass, merge } from "../attributes.ts"
import type { LcButtonLinkToProps, LcButtonProps, LcButtonToProps } from "../generated/types.ts"
import { type Child, type Html, h, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { formButton, linkTo } from "../support.tsx"
import { t } from "../translate.ts"
import { glassClasses } from "./glass.tsx"
import { LcIcon } from "./icon.tsx"

/** Fixes the look of a button: the root's attributes (lc_button_root). */
export function buttonRoot({
  variant,
  tone,
  size,
  block,
  layout = "inline",
  elevated = false,
}: Record<string, any>): Attrs {
  if (elevated && variant === "glass")
    throw new TypeError("elevated lifts a button off what is behind it; a glass one already floats")
  const classes = lcClass(
    "lc-button",
    variant,
    tone === "default" ? null : tone,
    size,
    block ? "block" : null,
    layout === "inline" ? null : layout,
    elevated ? "elevated" : null,
  )
  return {
    class: [classes, variant === "glass" ? glassClasses("bar") : null].filter(Boolean).join(" "),
    data: { slot: "button" },
  }
}

/** The icon and the content, in the order icon_position says. */
function content(text: Child, name: string | null, position: string): Child {
  const glyph = name ? <LcIcon name={name} data-icon={`inline-${position}`} /> : null
  return position === "end" ? [text, glyph] : [glyph, text]
}

const text = (html: string) =>
  html
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()

/** Seconds as the cooldown script writes them: m:ss, or h:mm:ss from an hour. */
function waitingText(label: string, seconds: number): string {
  const [hours, minutes, rest] = [
    Math.floor(seconds / 3600),
    Math.floor((seconds % 3600) / 60),
    seconds % 60,
  ]
  const pad = (number: number) => String(number).padStart(2, "0")
  const time = hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${minutes}:${pad(rest)}`
  return label.replaceAll("%{seconds}", String(seconds)).replaceAll("%{time}", time)
}

/** A button that can't be pressed until availableAt: it waits as aria-disabled, with its content in a template. */
function wait(
  attributes: Attrs,
  body: Child,
  availableAt: unknown,
  waitingLabel: unknown,
): [Attrs, Child] {
  const at =
    availableAt instanceof Date
      ? availableAt.getTime()
      : typeof availableAt === "number"
        ? availableAt
        : NaN
  if (Number.isNaN(at)) throw new TypeError("LcButton: availableAt must be a Date")
  const label = text(render(body))
  if (!label && !waitingLabel)
    throw new TypeError("A button with availableAt needs a text content or waitingLabel")
  const seconds = Math.ceil((at - Date.now()) / 1000)
  const waiting =
    typeof waitingLabel === "string" && waitingLabel
      ? waitingLabel
      : t(
          seconds >= 60 ? "lostcoords.ui.button.waiting_time" : "lostcoords.ui.button.waiting",
          seconds >= 60 ? { label, time: "%{time}" } : { label, seconds: "%{seconds}" },
        )
  const available = t("lostcoords.ui.button.available", {
    label:
      label ||
      waiting
        .replace(/%\{(?:seconds|time)\}/g, "")
        .trim()
        .replace(/\s+/g, " "),
  })
  const marked = merge(attributes, {
    data: { lc_available_at: at, lc_waiting_label: waiting, lc_available_label: available },
  })
  if (seconds <= 0) return [marked, body]
  return [
    merge(marked, { aria: { disabled: true } }),
    [
      <span data-slot="button-wait">{waitingText(waiting, seconds)}</span>,
      <template data-slot="button-ready">{body}</template>,
    ],
  ]
}

/** A button. Its text is the content; icon puts a Heroicon beside it. */
export function LcButton({ children, ...props }: LcButtonProps): Html {
  const [options, rest] = parse("button", "LcButton", props)
  const { icon: name, iconPosition: position, busy, availableAt, waitingLabel } = options
  let attributes: Attrs = merge(
    { ...buttonRoot(options), type: "button", disabled: busy ? true : null },
    { aria: { busy: busy ? true : null } },
  )
  let inner = content(children, name, position)
  if (availableAt) [attributes, inner] = wait(attributes, inner, availableAt, waitingLabel)
  return <button {...flat(merge(attributes, rest))}>{inner}</button>
}

/** A button that is a link. */
export function LcButtonLinkTo({ children, url, ...props }: LcButtonLinkToProps): Html {
  const [options, rest] = parse("button", "LcButtonLinkTo", props)
  const attributes = merge(buttonRoot(options), rest)
  if (attributes.disabled)
    throw new TypeError("Links cannot be disabled; use LcButton for a disabled control")
  return linkTo(content(children, options.icon, options.iconPosition), url, attributes)
}

/** A button in a form of its own, as Rails' button_to writes it. */
export function LcButtonTo({ children, url, ...props }: LcButtonToProps): Html {
  const [options, rest] = parse("button", "LcButtonTo", props)
  let attributes = buttonRoot(options)
  let inner = content(children, options.icon, options.iconPosition)
  if (options.availableAt)
    [attributes, inner] = wait(attributes, inner, options.availableAt, options.waitingLabel)
  return formButton(inner, url, {
    ...merge(attributes, rest),
    form: merge({ class: "lc-button-form" }, options.formAttributes),
  })
}
