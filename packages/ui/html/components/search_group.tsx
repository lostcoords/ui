/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { SearchGroupProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { captureContent, lcLabel } from "../support.tsx"

/** A titled group of results. */
export function lcSearchGroup(props: SearchGroupProps, content?: Child | (() => Child)): Html {
  const { title, ...given } = props
  const [, rest] = parse("search_group", "lc_search_group", given)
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
      {content === undefined ? null : captureContent(content, undefined as never)}
    </div>
  )
}
