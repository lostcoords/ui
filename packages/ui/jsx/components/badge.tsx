/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import icons from "../../icons/icons.json" with { type: "json" }
import type { LcBadgeProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"
import { LcIcon } from "./icon.tsx"

/** A short label for a status or a count. Text content truncates; Html renders as it is. */
export function LcBadge({ children, ...props }: LcBadgeProps): Html {
  const [options, rest] = parse("badge", "LcBadge", props)
  if (options.inline) options.shape ??= "round"
  const { icon } = options
  const body =
    typeof children === "string" || children == null ? (
      <span data-slot="badge-label">{children}</span>
    ) : (
      children
    )
  return (
    <span {...rootAttrs("badge", options, rest)}>
      {icon != null && (
        <LcIcon
          name={icon}
          variant={Object.hasOwn(icons.icons.micro, icon) ? "micro" : "mini"}
          aria={{ hidden: true }}
        />
      )}
      {body}
    </span>
  )
}
