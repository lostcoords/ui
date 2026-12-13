/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { LcSkeletonProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A placeholder, a line of text tall and full width unless shape and height say otherwise. */
export function LcSkeleton(props: LcSkeletonProps): Html {
  const [{ shape, height }, rest] = parse("skeleton", "LcSkeleton", props)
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
  const defaults = {
    class: lcClass("lc-skeleton", shape === "line" ? null : shape),
    style: size ? `--lc-skeleton-height: ${size}` : null,
    aria: { hidden: true },
    data: { slot: "skeleton" },
  }
  return <span {...attributes(defaults, rest)} />
}
