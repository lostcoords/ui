/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { LcPagerProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel, linkTo } from "../support.tsx"
import { t } from "../translate.ts"
import { LcIcon } from "./icon.tsx"
import { LcIconButtonLinkTo } from "./icon_button.tsx"

type Page = readonly [Child, string]
const LINKS = {
  previous: { icon: "arrow-left", rel: "prev", slot: "pager-previous" },
  next: { icon: "arrow-right", rel: "next", slot: "pager-next" },
} as const

function link(direction: "previous" | "next", [title, url]: Page, variant: string): Html {
  lcLabel(title, "title")
  const word = t(`lostcoords.ui.pager.${direction}`)
  const arrow = <LcIcon name={LINKS[direction].icon} variant="mini" />
  const attributes = { rel: LINKS[direction].rel, data: { slot: LINKS[direction].slot } }
  if (variant === "icons")
    return (
      <LcIconButtonLinkTo
        label={`${word}: ${title}`}
        url={url}
        size="sm"
        rel={attributes.rel}
        data-slot={attributes.data.slot}
      >
        {arrow}
      </LcIconButtonLinkTo>
    )
  const direction_ = (
    <span data-slot="pager-direction">
      {direction === "previous" ? [arrow, word] : [word, arrow]}
    </span>
  )
  return linkTo([direction_, <span data-slot="pager-title">{title}</span>], url, attributes)
}

/** Links to the previous and next pages of a sequence. The links carry rel="prev" and rel="next". */
export function LcPager(props: LcPagerProps): Html {
  const [{ previous, next, label, variant }, rest] = parse("pager", "LcPager", props)
  lcLabel(label, "label")
  if (previous == null && next == null) throw new TypeError("LcPager needs a previous or next page")
  const links = (["previous", "next"] as const).map((direction) => {
    const page = direction === "previous" ? previous : next
    if (page == null) return variant === "cards" ? <span aria-hidden="true" /> : null
    return link(direction, page, variant)
  })
  return (
    <nav
      {...attributes(
        {
          class: lcClass("lc-pager", variant === "cards" ? null : variant),
          aria: { label },
          data: { slot: "pager" },
        },
        rest,
      )}
    >
      {links}
    </nav>
  )
}
