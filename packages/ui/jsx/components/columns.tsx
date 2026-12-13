/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { LcColumnsProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** Groups that flow into balanced columns, without breaking a group across two. */
export function LcColumns({ children, ...props }: LcColumnsProps): Html {
  const [{ count, as }, rest] = parse("columns", "LcColumns", props)
  return h(
    as,
    attributes({ class: lcClass("lc-columns", count === 2 ? null : count) }, rest),
    children,
  )
}
