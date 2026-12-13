/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { LcContainerProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** The page's width, centred. */
export function LcContainer({ children, ...props }: LcContainerProps): Html {
  const [{ size, as }, rest] = parse("container", "LcContainer", props)
  return h(
    as,
    attributes({ class: lcClass("lc-container", size === "page" ? null : size) }, rest),
    children,
  )
}
