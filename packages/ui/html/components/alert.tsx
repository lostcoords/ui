/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass } from "../attributes.ts"
import type { AlertActionsPartProps, AlertProps } from "../generated/types.ts"
import { type Child, type Html, h, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { present } from "../support.tsx"
import { lcIcon } from "./icon.tsx"

export const ICONS: Record<string, string> = {
  default: "information-circle",
  primary: "information-circle",
  success: "check-circle",
  warning: "exclamation-triangle",
  destructive: "exclamation-circle",
}

/** The icon an alert, and a toast, shows for its tone. */
export const alertIcon = (tone: string): Html =>
  lcIcon({ name: ICONS[tone] as string, variant: "mini", data: { slot: "alert-icon" } })

/** What an alert's content function gets: its actions part. */
export type AlertBuilder = {
  actions: (props?: AlertActionsPartProps, content?: Child) => Html
  signatures: Record<string, string[]>
}

export const alertBuilder: AlertBuilder = {
  actions: (props = {}, content) => (
    <div {...attributes({ data: { slot: "alert-actions" } }, props)}>{content}</div>
  ),
  signatures: {},
}

/** A message in place. Content adds to it below the message, and as a function it gets a builder with an actions part. */
export function lcAlert(
  props: AlertProps = {},
  content?: Child | ((builder: AlertBuilder) => Child),
): Html {
  const { message, ...given } = props as AlertProps & { message?: Child }
  const [{ title, tone }, rest] = parse("alert", "lc_alert", given)
  const extra = typeof content === "function" ? content(alertBuilder) : content
  if (!present(message as Child) && !present(title) && !present(extra as Child))
    throw new TypeError("lc_alert needs a message, a title or a block")
  const body = [
    present(title) ? <p data-slot="alert-title">{title}</p> : null,
    present(message as Child) ? <p data-slot="alert-description">{message}</p> : null,
    render(extra as Child) ? extra : null,
  ]
  const defaults = {
    class: lcClass("lc-alert", tone),
    role: tone === "destructive" ? "alert" : "status",
    data: { slot: "alert" },
  }
  return (
    <div {...attributes(defaults, rest)}>
      {lcIcon({ name: ICONS[tone] as string, variant: "mini", data: { slot: "alert-icon" } })}
      <div data-slot="alert-body">{body}</div>
    </div>
  )
}
