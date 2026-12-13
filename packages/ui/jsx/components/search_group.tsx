/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { LcSearchGroupProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"

/** A titled group of results. */
export function LcSearchGroup({ children, title, ...props }: LcSearchGroupProps): Html {
  const [, rest] = parse("search_group", "LcSearchGroup", props)
  lcLabel(title, "title")
  return (
    <div
      {...attributes(
        { role: "group", aria: { label: title }, data: { slot: "search-group" } },
        rest,
      )}
    >
      <p aria-hidden="true" data-slot="search-group-title">
        {title}
      </p>
      {children}
    </div>
  )
}
