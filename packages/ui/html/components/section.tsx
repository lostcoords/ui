/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, classNames, lcClass } from "../attributes.ts"
import type { SectionProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { lcHeading as heading } from "./heading.tsx"
import { lcSectionHeader as sectionHeader } from "./section_header.tsx"
import { lcStack as stack } from "./stack.tsx"

/** A titled section: the heading row, then the content in a stack. */
export function lcSection(props: SectionProps, content?: Child): Html {
  const [{ title, level, actions, anchor, header_from }, rest] = parse(
    "section",
    "lc_section",
    props,
  )
  lcLabel(title, "title")
  if (anchor && !rest.id) throw new TypeError("anchor: true needs an id")
  const classes = classNames(
    lcClass("lc-section", header_from ? `header-from-${header_from}` : null),
    anchor ? "lc-anchor-target" : null,
  )
  const title_ = heading({ level, size: "heading", anchor: anchor ? rest.id : null }, title)
  const more = typeof actions === "function" ? actions() : actions
  return (
    <section {...attributes({ class: classes }, rest)}>
      {sectionHeader({}, [title_, more])}
      {stack({}, content)}
    </section>
  )
}
