/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { TextProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A run of text in the kit's type scale. */
export function lcText(props: TextProps = {}, content?: Child): Html {
  const [{ size, tone, as }, rest] = parse("text", "lc_text", props)
  return h(
    as,
    attributes(
      {
        class: lcClass("lc-text", size === "body" ? null : size, tone === "default" ? null : tone),
      },
      rest,
    ),
    content,
  )
}
