/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { LcIconBadgeProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"
import { lcSize, present } from "../support.tsx"
import { LcIcon } from "./icon.tsx"

/** A tile around an icon or an emoji. */
export function LcIconBadge({ children, ...props }: LcIconBadgeProps): Html {
  const [options, rest] = parse("icon_badge", "LcIconBadge", props)
  const { icon } = options
  if ([icon, present(children) ? children : null].filter((value) => value != null).length > 1)
    throw new TypeError("LcIconBadge takes an icon or children, not both")
  const [size, style] = lcSize("--lc-icon-badge-size", options.size)
  return (
    <span {...rootAttrs("icon_badge", { ...options, size }, rest, { style })}>
      {icon ? <LcIcon name={icon} /> : children}
    </span>
  )
}
