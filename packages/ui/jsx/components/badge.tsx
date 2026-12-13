/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { LcBadgeProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A short label for a status or a count. Text content truncates; Html renders as it is. */
export function LcBadge({ children, ...props }: LcBadgeProps): Html {
  const [{ tone, shape }, rest] = parse("badge", "LcBadge", props)
  const body =
    typeof children === "string" || children == null ? (
      <span data-slot="badge-label">{children}</span>
    ) : (
      children
    )
  return (
    <span
      {...attributes(
        {
          class: lcClass("lc-badge", tone, shape === "square" ? null : shape),
          data: { slot: "badge" },
        },
        rest,
      )}
    >
      {body}
    </span>
  )
}
