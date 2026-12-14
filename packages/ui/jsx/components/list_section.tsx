/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import type { LcListSectionProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { pieceAttrs, rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"
import { lcLabel, present } from "../support.tsx"

/** A titled group of list rows: the heading, then the children, then an optional footnote. */
export function LcListSection({ children, heading, ...props }: LcListSectionProps): Html {
  const [options, rest] = parse("list_section", "LcListSection", props)
  const { footnote, level } = options
  lcLabel(heading, "heading")
  const headingId = rest.id ? `${rest.id}-heading` : null
  return (
    <section {...rootAttrs("list_section", options, rest, { aria: { labelledby: headingId } })}>
      {h(
        `h${level}`,
        pieceAttrs("list_section", "heading", options, null, { id: headingId }),
        heading,
      )}
      {children}
      {present(footnote) ? (
        <p {...pieceAttrs("list_section", "footnote", options, null)}>{footnote}</p>
      ) : null}
    </section>
  )
}
