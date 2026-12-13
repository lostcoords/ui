/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { ErrorSummaryProps } from "../generated/types.ts"
import { type Child, type Html, h, raw } from "../jsx.ts"
import { parse } from "../spec.ts"
import { linkTo } from "../support.tsx"
import { lcAlert as alert } from "./alert.tsx"

type Message = string | [string, string?] | { full_message: string }

/** One box that says what went wrong, for the top of a form that failed: errors are messages, or [message, control_id] pairs that link to their control. With none it renders nothing. */
export function lcErrorSummary(
  props: ErrorSummaryProps & { errors?: Message | Message[] | null },
): Html {
  const { errors: given, ...options } = props
  const [{ title }, rest] = parse("error_summary", "lc_error_summary", options)
  const list = given == null ? [] : Array.isArray(given) ? (given as Message[]) : [given as Message]
  const errors = list
    .map((error): [string, string | undefined] => {
      if (typeof error === "object" && !Array.isArray(error)) return [error.full_message, undefined]
      return Array.isArray(error) ? [error[0] ?? "", error[1]] : [error, undefined]
    })
    .filter(([message]) => message.trim() !== "")
  if (!errors.length) return raw("")
  const items = errors.map(([message, id]) => (
    <li>{id ? linkTo(message, `#${id}`, { class: "lc-link" }) : message}</li>
  ))
  return alert(
    {
      title,
      tone: "destructive",
      ...(attributes(
        { tabindex: -1, autofocus: true, data: { slot: "error-summary" } },
        rest,
      ) as object),
    } as never,
    (<ul data-slot="error-summary-list">{items}</ul>) as Child,
  )
}
