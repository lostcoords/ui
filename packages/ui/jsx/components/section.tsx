/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, classNames, lcClass } from "../attributes.ts"
import type { LcSectionProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { LcHeading } from "./heading.tsx"
import { LcSectionHeader } from "./section_header.tsx"
import { LcStack } from "./stack.tsx"

/** A titled section: the heading row, then the content in a stack. */
export function LcSection({ children, ...props }: LcSectionProps): Html {
  const [{ title, level, actions, anchor, headerFrom }, rest] = parse("section", "LcSection", props)
  lcLabel(title, "title")
  if (anchor && !rest.id) throw new TypeError("LcSection: anchor needs an id")
  const classes = classNames(
    lcClass("lc-section", headerFrom ? `header-from-${headerFrom}` : null),
    anchor ? "lc-anchor-target" : null,
  )
  return (
    <section {...attributes({ class: classes }, rest)}>
      <LcSectionHeader>
        <LcHeading level={level} size="heading" anchor={anchor ? (rest.id as string) : undefined}>
          {title}
        </LcHeading>
        {actions}
      </LcSectionHeader>
      <LcStack>{children}</LcStack>
    </section>
  )
}
