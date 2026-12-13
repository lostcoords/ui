/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { LcSeparatorProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"

/** A line between content: an <hr>, or role="separator"; decorative draws it for the eye only. */
export function LcSeparator(props: LcSeparatorProps): Html {
  const { label, ...given } = props
  const [options, rest] = parse("separator", "LcSeparator", given)
  const { orientation, decorative } = options
  const vertical = orientation === "vertical"
  const text = label ? <span data-slot="separator-label">{label}</span> : null
  if (!decorative && !vertical && !text) return <hr {...rootAttrs("separator", options, rest)} />
  const required = decorative
    ? { aria: { hidden: text ? null : true } }
    : {
        role: "separator",
        aria: { orientation: vertical ? orientation : null, label: text ? String(label) : null },
      }
  return <div {...rootAttrs("separator", options, rest, {}, required)}>{text}</div>
}
