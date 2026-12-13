/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { LcBreadcrumbProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { linkTo } from "../support.tsx"
import { LcIcon } from "./icon.tsx"

/** items: [[label, url], …, label]. The last item is the current page. */
export function LcBreadcrumb({ items: given, ...props }: LcBreadcrumbProps): Html {
  const [{ label }, rest] = parse("breadcrumb", "LcBreadcrumb", props)
  const items = (Array.isArray(given) ? given : [given]).map(
    (item) => (Array.isArray(item) ? item : [item]) as [string, string?],
  )
  if (items.length === 0) throw new TypeError("LcBreadcrumb needs at least one item")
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
              {current ? null : <LcIcon name="chevron-right" variant="mini" />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
