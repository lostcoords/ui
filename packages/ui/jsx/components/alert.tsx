/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass } from "../attributes.ts"
import type { LcAlertActionsProps, LcAlertProps } from "../generated/types.ts"
import { type Html, h, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, part, present, scoped } from "../support.tsx"
import { LcIcon } from "./icon.tsx"

export const ICONS: Record<string, string> = {
  default: "information-circle",
  primary: "information-circle",
  success: "check-circle",
  warning: "exclamation-triangle",
  destructive: "exclamation-circle",
}

/** The icon an alert, and a toast, shows for its tone. */
export const alertIcon = (tone: string): Html => (
  <LcIcon name={ICONS[tone] as string} variant="mini" data={{ slot: "alert-icon" }} />
)

/** What LcAlert collects: its Actions part. */
const alertParts = {
  Actions: ({ children, ...props }: LcAlertActionsProps): Html => {
    const [, rest] = parse("alert", "Actions", props)
    return <div {...attributes({ data: { slot: "alert-actions" } }, rest)}>{children}</div>
  },
}

/**
 * A message in place. Its text is the message; elements and parts (`<LcAlert.Actions>`) follow it,
 * in the order they are written.
 */
function Alert({ children, ...props }: LcAlertProps): Html {
  const [{ title, tone }, rest] = parse("alert", "LcAlert", props)
  const { content, all } = collect(children, "LcAlert", alertParts)
  const texts = content.filter((child) => typeof child === "string" || typeof child === "number")
  const message = texts.join("")
  const extra = all.filter((child) => !texts.includes(child as string))
  if (!present(message) && !present(title) && !present(extra))
    throw new TypeError("LcAlert needs a message, a title or children")
  const body = [
    present(title) ? <p data-slot="alert-title">{title}</p> : null,
    present(message) ? <p data-slot="alert-description">{message}</p> : null,
    render(extra) ? extra : null,
  ]
  const defaults = {
    class: lcClass("lc-alert", tone),
    role: tone === "destructive" ? "alert" : "status",
    data: { slot: "alert" },
  }
  return (
    <div {...attributes(defaults, rest)}>
      {alertIcon(tone)}
      <div data-slot="alert-body">{body}</div>
    </div>
  )
}

export const LcAlert = Object.assign(scoped(Alert), {
  Actions: part<LcAlertActionsProps>("LcAlert", "Actions"),
})
