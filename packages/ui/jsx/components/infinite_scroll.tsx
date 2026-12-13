/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { LcInfiniteScrollProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { t } from "../translate.ts"
import { LcButtonLinkTo } from "./button.tsx"
import { LcSpinner } from "./spinner.tsx"

/**
 * A page of items followed by a link to the next page, with htmx: the link's element has `hx-get` and
 * `hx-trigger="revealed"`, so as it reaches the screen the next page's items are added to the list and the link
 * moves on to the page after (the answer is a page with the list, or only the list: the same `LcInfiniteScroll`
 * with the same `id`). Without JavaScript it is a link to the next page. `next` is its URL, null on the last page.
 */
export function LcInfiniteScroll({ children, id, ...props }: LcInfiniteScrollProps): Html {
  const [{ next, as, moreLabel, itemsAttributes, start }, rest] = parse(
    "infinite_scroll",
    "LcInfiniteScroll",
    props,
  )
  lcLabel(id, "id")
  lcLabel(moreLabel, "more_label")
  if (next != null && typeof next !== "string") throw new TypeError("next: takes a URL or null")

  const items = h(
    as,
    attributes({ data: { slot: "infinite-scroll-items" } }, itemsAttributes),
    children,
  )
  const status = (
    <p
      class="lc-sr-only"
      role="status"
      data-slot="infinite-scroll-status"
      data-one={t("lostcoords.ui.infinite_scroll.loaded.one", { count: "%{count}" })}
      data-other={t("lostcoords.ui.infinite_scroll.loaded.other", { count: "%{count}" })}
      data-failed={t("lostcoords.ui.infinite_scroll.failed")}
    />
  )
  const loader = next ? (
    <div
      id={`${id}-next`}
      data-slot="infinite-scroll-next"
      hx-get={next}
      hx-trigger={start === "manual" ? "lc:next" : "revealed"}
      hx-target="previous"
      hx-swap="beforeend"
      hx-select={`[id="${id}"] > [data-slot="infinite-scroll-items"] > *`}
      hx-select-oob={`[id="${id}-next"]`}
    >
      <LcButtonLinkTo url={next} variant="outline" rel="next" data={{ turbo_prefetch: false }}>
        <LcSpinner size="sm" label={null} data-icon="inline-start" />
        {moreLabel}
      </LcButtonLinkTo>
    </div>
  ) : null
  return (
    <div
      {...attributes({ id, class: "lc-infinite-scroll", data: { slot: "infinite-scroll" } }, rest)}
    >
      {items}
      {loader}
      {status}
    </div>
  )
}
