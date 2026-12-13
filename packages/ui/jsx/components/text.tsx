/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { LcTextProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"

/** A run of text in the kit's type scale. */
export function LcText({ children, ...props }: LcTextProps): Html {
  const [options, rest] = parse("text", "LcText", props)
  return h(options.as, rootAttrs("text", options, rest), children)
}
