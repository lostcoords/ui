/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { LcErrorSummaryProps } from "../generated/types.ts"
import { type Child, type Html, h, raw } from "../jsx.ts"
import { parse } from "../spec.ts"
import { linkTo, present } from "../support.tsx"
import { LcAlert } from "./alert.tsx"

/** One box that says what went wrong, for the top of a form that failed: errors are messages, or [message, controlId] pairs that link to their control. With none it renders nothing. */
export function LcErrorSummary({ errors: given, ...props }: LcErrorSummaryProps): Html {
  const [{ title }, rest] = parse("error_summary", "LcErrorSummary", props)
  const list = given == null ? [] : Array.isArray(given) ? given : [given]
  const errors = list
    .map((error): [Child, string | undefined] =>
      Array.isArray(error)
        ? [error[0] as Child, error[1] as string | undefined]
        : [error, undefined],
    )
    .filter(([message]) => present(message))
  if (!errors.length) return raw("")
  return (
    <LcAlert
      title={title}
      tone="destructive"
      {...attributes({ tabindex: -1, autofocus: true, data: { slot: "error-summary" } }, rest)}
    >
      <ul data-slot="error-summary-list">
        {errors.map(([message, id]) => (
          <li>{id ? linkTo(message, `#${id}`, { class: "lc-link" }) : message}</li>
        ))}
      </ul>
    </LcAlert>
  )
}
