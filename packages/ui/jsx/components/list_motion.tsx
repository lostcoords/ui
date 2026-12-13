/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { LcListMotionProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A list whose rows come, change and go through page refreshes, each with its own motion. */
export function LcListMotion({ children, ...props }: LcListMotionProps): Html {
  const [{ as, item }, rest] = parse("list_motion", "LcListMotion", props)
  return h(
    as,
    attributes({ data: { lc_list_motion: item == null ? "" : String(item) } }, rest),
    children,
  )
}
