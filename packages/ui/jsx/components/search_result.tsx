/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { LcSearchResultProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel, present } from "../support.tsx"
import { LcIcon } from "./icon.tsx"
import { LcIconBadge } from "./icon_badge.tsx"

/** One result: a link with an optional icon badge and a line of detail. Children replace the title and detail. */
export function LcSearchResult({ children, title, url, ...props }: LcSearchResultProps): Html {
  const [{ detail, icon, keywords }, rest] = parse("search_result", "LcSearchResult", props)
  lcLabel(url, "url")
  if (children === undefined) lcLabel(title, "title")
  const defaults = {
    class: "lc-search-result",
    data: { slot: "search-result", lc_search_keywords: present(keywords) ? keywords : null },
  }
  const body =
    children !== undefined ? (
      children
    ) : (
      <span data-slot="search-result-text">
        <span data-slot="search-result-title">{title}</span>
        <span data-slot="search-result-detail">{detail}</span>
      </span>
    )
  return (
    <a {...attributes(defaults, rest, { href: url })}>
      {icon ? <LcIconBadge icon={icon} /> : null}
      {body}
      <LcIcon name="arrow-turn-down-left" data-slot="search-result-enter" />
    </a>
  )
}
