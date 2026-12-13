/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { LcSkeletonProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"

/** A placeholder, a line of text tall and full width unless shape and height say otherwise. */
export function LcSkeleton(props: LcSkeletonProps): Html {
  const [options, rest] = parse("skeleton", "LcSkeleton", props)
  const { height } = options
  if (typeof height === "number" && !(height > 0))
    throw new TypeError(
      `LcSkeleton: height ${height} isn't a positive number of steps; use a number above 0, "sm", "md" or "lg"`,
    )
  const size =
    typeof height === "number"
      ? `calc(var(--spacing) * ${height})`
      : height
        ? `var(--spacing-control-${height})`
        : null
  const defaults = { style: size ? `--lc-skeleton-height: ${size}` : null, aria: { hidden: true } }
  return <span {...rootAttrs("skeleton", options, rest, defaults)} />
}
