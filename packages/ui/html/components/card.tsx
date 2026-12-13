/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { CardProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A surface. It stacks its children with the same inset it pads with. */
export function lcCard(props: CardProps = {}, content?: Child): Html {
  const [{ padding, tone, variant, as }, rest] = parse("card", "lc_card", props)
  const classes = lcClass(
    "lc-card",
    padding === "md" ? null : `padding-${padding}`,
    tone === "default" ? null : tone,
    variant === "default" ? null : variant,
  )
  return h(as, attributes({ class: classes, data: { slot: "card" } }, rest), content)
}
