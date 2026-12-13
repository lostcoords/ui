/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { ListSectionProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel, present } from "../support.tsx"

/** A titled group of list rows: the heading, then the content, then an optional footnote. */
export function lcListSection(props: ListSectionProps, content?: Child): Html {
  const { heading, ...given } = props as ListSectionProps & { heading?: Child }
  const [{ footnote, level }, rest] = parse("list_section", "lc_list_section", given)
  lcLabel(heading, "heading")
  const headingId = rest.id ? `${rest.id}-heading` : null
  const defaults = {
    class: "lc-list-section",
    aria: { labelledby: headingId },
    data: { slot: "list-section" },
  }
  return (
    <section {...attributes(defaults, rest)}>
      {h(`h${level}`, { id: headingId, "data-slot": "list-section-heading" }, heading)}
      {content}
      {present(footnote) ? <p data-slot="list-section-footnote">{footnote}</p> : null}
    </section>
  )
}
