/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { SearchResultProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { captureContent, lcLabel, present } from "../support.tsx"
import { icon as renderIcon } from "./icon.tsx"
import { iconBadge } from "./icon_badge.tsx"

/** One result: a link with an optional icon badge and a line of detail. A block replaces the title and detail. */
export function lcSearchResult(props: SearchResultProps, content?: Child | (() => Child)): Html {
  const { title, url, ...given } = props
  const [{ detail, icon, keywords }, rest] = parse("search_result", "lc_search_result", given)
  lcLabel(url, "url")
  if (content === undefined) lcLabel(title, "title")
  const block = content === undefined ? undefined : captureContent(content, undefined as never)
  const defaults = {
    class: "lc-search-result",
    data: { slot: "search-result", lc_search_keywords: present(keywords) ? keywords : null },
  }
  const body =
    block !== undefined ? (
      block
    ) : (
      <span data-slot="search-result-text">
        <span data-slot="search-result-title">{title}</span>
        <span data-slot="search-result-detail">{detail}</span>
      </span>
    )
  return (
    <a {...attributes(defaults, rest, { href: url })}>
      {icon ? iconBadge({ icon }) : null}
      {body}
      {renderIcon({ name: "arrow-turn-down-left", data: { slot: "search-result-enter" } })}
    </a>
  )
}
