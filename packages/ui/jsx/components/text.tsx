/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { LcTextProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A run of text in the kit's type scale. */
export function LcText({ children, ...props }: LcTextProps): Html {
  const [{ size, tone, as }, rest] = parse("text", "LcText", props)
  return h(
    as,
    attributes(
      {
        class: lcClass("lc-text", size === "body" ? null : size, tone === "default" ? null : tone),
      },
      rest,
    ),
    children,
  )
}
