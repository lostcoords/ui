/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import type { LcSearchResultProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { pieceAttrs, rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"
import { lcLabel, present } from "../support.tsx"
import { LcIcon } from "./icon.tsx"
import { LcIconBadge } from "./icon_badge.tsx"

/** One result: a link with an optional icon badge and a line of detail. Children replace the title and detail. */
export function LcSearchResult({ children, title, url, ...props }: LcSearchResultProps): Html {
  const [options, rest] = parse("search_result", "LcSearchResult", props)
  const { detail, icon, keywords } = options
  lcLabel(url, "url")
  if (children === undefined) lcLabel(title, "title")
  const body =
    children !== undefined ? (
      children
    ) : (
      <span {...pieceAttrs("search_result", "text", options, null)}>
        <span {...pieceAttrs("search_result", "title", options, null)}>{title}</span>
        <span {...pieceAttrs("search_result", "detail", options, null)}>{detail}</span>
      </span>
    )
  return (
    <a
      {...rootAttrs(
        "search_result",
        options,
        rest,
        { data: { lc_search_keywords: present(keywords) ? keywords : null } },
        { href: url },
      )}
    >
      {icon ? <LcIconBadge icon={icon} /> : null}
      {body}
      <LcIcon name="arrow-turn-down-left" data-slot="search-result-enter" />
    </a>
  )
}
