/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { InlineProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A row of children that wraps, centred on the cross axis. */
export function lcInline(props: InlineProps = {}, content?: Child): Html {
  const [{ gap, as }, rest] = parse("inline", "lc_inline", props)
  return h(
    as,
    attributes({ class: lcClass("lc-inline", gap === "related" ? null : gap) }, rest),
    content,
  )
}
