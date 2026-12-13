/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { SeparatorProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A line between content: an <hr>, or role="separator"; decorative: true draws it for the eye only. */
export function lcSeparator(props: SeparatorProps = {}): Html {
  const { label, ...given } = props
  const [{ orientation, tone, decorative }, rest] = parse("separator", "lc_separator", given)
  const vertical = orientation === "vertical"
  const defaults = {
    class: lcClass("lc-separator", vertical ? "vertical" : null, tone === "default" ? null : tone),
    data: { slot: "separator" },
  }
  const text = label ? <span data-slot="separator-label">{label}</span> : null
  if (!decorative && !vertical && !text) return <hr {...attributes(defaults, rest)} />
  const required = decorative
    ? { aria: { hidden: text ? null : true } }
    : {
        role: "separator",
        aria: { orientation: vertical ? orientation : null, label: text ? String(label) : null },
      }
  return <div {...attributes(defaults, rest, required)}>{text}</div>
}
