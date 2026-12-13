/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { PaginationProps } from "../generated/types.ts"
import { type Child, Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel, linkTo } from "../support.tsx"
import { t } from "../translate.ts"
import { lcIcon as icon } from "./icon.tsx"

const SLOTS = 7
const STEPS = {
  previous: { icon: "chevron-left", rel: "prev", slot: "pagination-previous" },
  next: { icon: "chevron-right", rel: "next", slot: "pagination-next" },
} as const
const PLACEHOLDER = /\{page\}|%7Bpage%7D/gi

/** The page numbers to show and "gap" where some are left out, Pagy's way. */
export function series(page: number, pages: number, slots: number): (number | "gap")[] {
  if (slots >= pages) return Array.from({ length: pages }, (_, index) => index + 1)
  const half = Math.floor((slots - 1) / 2)
  const current = Math.min(Math.max(page, 1), pages)
  const start =
    current <= half ? 1 : current > pages - slots + half ? pages - slots + 1 : current - half
  const out: (number | "gap")[] = Array.from({ length: slots }, (_, index) => start + index)
  if (slots < SLOTS) return out
  out[0] = 1
  if (out[1] !== 2) out[1] = "gap"
  if (out[out.length - 2] !== pages - 1) out[out.length - 2] = "gap"
  out[out.length - 1] = pages
  return out
}

function pageItem(number: number | "gap", page: number, href: (page: number) => string): Html {
  if (number === "gap") return <li data-slot="pagination-gap">…</li>
  const link = linkTo(String(number), href(number), {
    aria: {
      label: t("lostcoords.ui.pagination.page", { page: number }),
      current: number === page ? "page" : null,
    },
    data: { slot: "pagination-link" },
  })
  return <li data-slot="pagination-page">{link}</li>
}

function step(
  direction: "previous" | "next",
  target: number | null,
  href: (page: number) => string,
): Html {
  const { icon: name, rel, slot } = STEPS[direction]
  const glyph = icon({ name, variant: "mini" })
  const word = <span data-slot="pagination-word">{t(`lostcoords.ui.pagination.${direction}`)}</span>
  const content: Child = direction === "previous" ? [glyph, word] : [word, glyph]
  const link = target ? (
    linkTo(content, href(target), { rel, data: { slot: "pagination-link" } })
  ) : (
    <a role="link" aria-disabled="true" data-slot="pagination-link">
      {content}
    </a>
  )
  return <li data-slot={slot}>{link}</li>
}

/**
 * Numbered links to the pages of a list, with previous and next, in a labelled <nav>. A page's URL
 * comes from `url` (a template with {page}) or from the function given as content. Writes nothing for one page.
 */
export function lcPagination(props: PaginationProps, href?: (page: number) => string): Html {
  const { pagy: _pagy, ...given } = props as PaginationProps & { pagy?: unknown }
  const [{ page, pages, url, slots, label }, rest] = parse("pagination", "lc_pagination", given)
  lcLabel(label, "label")
  if (href && url) throw new TypeError("pass a block or url:, not both")
  if (page == null || pages == null) throw new TypeError("lc_pagination needs page: and pages:")
  const [current, last, size] = [Number(page), Number(pages), Number(slots ?? SLOTS)]
  if (!(size > 0)) throw new TypeError("slots: must be at least 1")
  if (last < 2) return new Html("")
  const target =
    href ?? (url ? (number: number) => String(url).replace(PLACEHOLDER, String(number)) : null)
  if (!target) throw new TypeError("lc_pagination needs a page's URL: pass a block or url:")
  const items = [
    step("previous", current > 1 ? Math.min(Math.max(current - 1, 1), last) : null, target),
    ...series(current, last, size).map((number) => pageItem(number, current, target)),
    <li data-slot="pagination-status">
      {t("lostcoords.ui.pagination.status", { page: current, pages: last })}
    </li>,
    step("next", current < last ? current + 1 : null, target),
  ]
  return (
    <nav
      {...attributes(
        { class: "lc-pagination", aria: { label }, data: { slot: "pagination" } },
        rest,
      )}
    >
      <ul data-slot="pagination-list">{items}</ul>
    </nav>
  )
}
