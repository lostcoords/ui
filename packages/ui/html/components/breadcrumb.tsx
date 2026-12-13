/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { BreadcrumbProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { linkTo } from "../support.tsx"
import { lcIcon as icon } from "./icon.tsx"

type Item = string | readonly [string, string?]
type Items = Item | readonly Item[]

/** items: [[label, url], …, label]. The last item is the current page. */
export function lcBreadcrumb(props: BreadcrumbProps & { items: Items }): Html {
  const { items: given, ...options } = props
  const [{ label }, rest] = parse("breadcrumb", "lc_breadcrumb", options)
  const items = (Array.isArray(given) ? given : [given]).map(
    (item) => (Array.isArray(item) ? item : [item]) as [string, string?],
  )
  if (items.length === 0) throw new TypeError("lc_breadcrumb needs at least one item")
  return (
    <nav
      {...attributes(
        { class: "lc-breadcrumb", aria: { label }, data: { slot: "breadcrumb" } },
        rest,
      )}
    >
      <ol>
        {items.map(([text, url], index) => {
          const current = index === items.length - 1
          const item =
            current || url == null ? (
              <span {...(current ? { "aria-current": "page" } : {})}>{text}</span>
            ) : (
              linkTo(text, url)
            )
          return (
            <li data-slot="breadcrumb-item">
              {item}
              {current ? null : icon({ name: "chevron-right", variant: "mini" })}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
