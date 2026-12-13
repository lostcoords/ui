/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass, merge } from "../attributes.ts"
import type { ListItemProps } from "../generated/types.ts"
import { type Child, Fragment, Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel, linkTo, present } from "../support.tsx"
import { lcIcon as iconComponent } from "./icon.tsx"
import { type Lazy, listWithin } from "./list_group.tsx"

/** The icon (a Heroicon name, or HTML), then the title and subtitle. */
export function listItemContent(title: Child, subtitle: Child, icon: unknown): Html {
  const glyph = present(icon as Child)
    ? icon instanceof Html
      ? icon
      : iconComponent({ name: String(icon) })
    : null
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
export function lcListItem(props: ListItemProps, content?: Lazy): Html {
  const { title: given_title, ...given } = props as ListItemProps & { title?: Child }
  const [{ subtitle, icon, link, link_attributes: linkAttributes, tone, as }, rest] = parse(
    "list_item",
    "lc_list_item",
    given,
  )
  lcLabel(given_title, "title")
  if (present(linkAttributes) && Object.keys(linkAttributes).length && !link)
    throw new TypeError("link_attributes: are for the title's link; give the item a link:")
  const title = link
    ? linkTo(
        given_title,
        link,
        merge(
          { class: "lc-link lc-link--stretch", data: { slot: "list-item-link" } },
          linkAttributes ?? {},
        ),
      )
    : given_title
  const defaults = {
    class: lcClass("lc-list-item", tone === "default" ? null : tone),
    type: as === "button" ? "button" : null,
    data: { slot: "list-item" },
  }
  return h(
    as,
    attributes(defaults, rest),
    listItemContent(title, subtitle, icon),
    listWithin(false, content),
  )
}
