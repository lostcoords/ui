/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { LcIconBadgeProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcSize, present } from "../support.tsx"
import { LcIcon } from "./icon.tsx"

/** A tile around an icon or an emoji. */
export function LcIconBadge({ children, ...props }: LcIconBadgeProps): Html {
  const [{ icon, size: given, shape, variant, tone }, rest] = parse(
    "icon_badge",
    "LcIconBadge",
    props,
  )
  if ([icon, present(children) ? children : null].filter((value) => value != null).length > 1)
    throw new TypeError("LcIconBadge takes an icon or children, not both")
  const [size, style] = lcSize("--lc-icon-badge-size", given)
  const defaults = {
    class: lcClass(
      "lc-icon-badge",
      size,
      shape === "square" ? null : shape,
      variant === "default" ? null : variant,
      tone,
    ),
    style,
    data: { slot: "icon-badge" },
  }
  return <span {...attributes(defaults, rest)}>{icon ? <LcIcon name={icon} /> : children}</span>
}
