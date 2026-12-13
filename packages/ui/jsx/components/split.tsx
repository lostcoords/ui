/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { LcSplitProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A main column and an aside: one column on small screens, and from lg a flexible main beside an aside of fixed width. */
export function LcSplit({ children, ...props }: LcSplitProps): Html {
  const [{ aside, as }, rest] = parse("split", "LcSplit", props)
  return h(
    as,
    attributes({ class: lcClass("lc-split", aside === "md" ? null : `aside-${aside}`) }, rest),
    children,
  )
}
