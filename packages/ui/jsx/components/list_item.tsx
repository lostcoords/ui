/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { merge } from "../attributes.ts"
import type { LcListItemProps } from "../generated/types.ts"
import { type Child, Fragment, Html, h } from "../jsx.ts"
import { rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"
import { lcLabel, linkTo, present } from "../support.tsx"
import { LcIcon } from "./icon.tsx"

/** The icon (a Heroicon name, or HTML), then the title and subtitle. */
export function listItemContent(title: Child, subtitle: Child, icon: unknown): Html {
  const glyph = present(icon as Child) ? (
    icon instanceof Html ? (
      icon
    ) : (
      <LcIcon name={String(icon)} />
    )
  ) : null
  return (
    <>
      {glyph ? (
        <span aria-hidden="true" data-slot="list-item-icon">
          {glyph}
        </span>
      ) : null}
      <span data-slot="list-item-text">
        <span data-slot="list-item-title">{title}</span>
        {present(subtitle) ? <span data-slot="list-item-subtitle">{subtitle}</span> : null}
      </span>
    </>
  )
}

/** The row layout without the row's surface, for an element inside a free-form row. */
export function LcListItem({ children, title: given, ...props }: LcListItemProps): Html {
  const [options, rest] = parse("list_item", "LcListItem", props)
  const { subtitle, icon, link, linkAttributes, as } = options
  lcLabel(given, "title")
  if (present(linkAttributes) && Object.keys(linkAttributes).length && !link)
    throw new TypeError("LcListItem: linkAttributes are for the title's link; give the item a link")
  const title = link
    ? linkTo(
        given,
        link,
        merge(
          { class: "lc-link lc-link--stretch", data: { slot: "list-item-link" } },
          linkAttributes ?? {},
        ),
      )
    : given
  const defaults = { type: as === "button" ? "button" : null }
  return h(
    as,
    rootAttrs("list_item", options, rest, defaults),
    listItemContent(title, subtitle, icon),
    children,
  )
}
