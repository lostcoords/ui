/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { BadgeProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A short label for a status or a count. Text content truncates; Html renders as it is. */
export function lcBadge(props: BadgeProps = {}, content?: Child): Html {
  const [{ tone, shape }, rest] = parse("badge", "lc_badge", props)
  const body =
    typeof content === "string" || content == null ? (
      <span data-slot="badge-label">{content}</span>
    ) : (
      content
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
