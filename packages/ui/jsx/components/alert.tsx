/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass } from "../attributes.ts"
import type { LcAlertActionsProps, LcAlertProps } from "../generated/types.ts"
import { type Child, type Html, h, render } from "../jsx.ts"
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

/** A run of text or numbers is one message paragraph; any other child stands where it was written. */
const inOrder = (children: Child[]): Child[] => {
  const out: Child[] = []
  let run: Child[] = []
  const flush = () => {
    if (run.length > 0 && present(run.join("")))
      out.push(<p data-slot="alert-description">{run.join("")}</p>)
    run = []
  }
  for (const child of children) {
    if (typeof child === "string" || typeof child === "number") run.push(child)
    else {
      flush()
      out.push(child)
    }
  }
  flush()
  return out
}

/**
 * A message in place. Its text is the message; elements and parts (`<LcAlert.Actions>`) stand where they are
 * written, so text after an element is a message paragraph of its own and nothing is moved.
 */
function Alert({ children, ...props }: LcAlertProps): Html {
  const [{ title, tone }, rest] = parse("alert", "LcAlert", props)
  const { all } = collect(children, "LcAlert", alertParts)
  const content = inOrder(all)
  if (!present(title) && !render(content).trim())
    throw new TypeError("LcAlert needs a message, a title or children")
  const body = [
    present(title) ? <p data-slot="alert-title">{title}</p> : null,
    render(content) ? content : null,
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
