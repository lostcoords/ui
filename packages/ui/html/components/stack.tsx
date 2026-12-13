/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { StackProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A column of children. */
export function lcStack(props: StackProps = {}, content?: Child): Html {
  const [{ gap, as }, rest] = parse("stack", "lc_stack", props)
  return h(
    as,
    attributes({ class: lcClass("lc-stack", gap === "content" ? null : gap) }, rest),
    content,
  )
}
