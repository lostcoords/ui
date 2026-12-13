/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { LcStackProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A column of children. */
export function LcStack({ children, ...props }: LcStackProps): Html {
  const [{ gap, as }, rest] = parse("stack", "LcStack", props)
  return h(
    as,
    attributes({ class: lcClass("lc-stack", gap === "content" ? null : gap) }, rest),
    children,
  )
}
