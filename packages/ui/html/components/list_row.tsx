/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type { ListRowProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { present } from "../support.tsx"
import { lcIcon as icon } from "./icon.tsx"
import { type Lazy, listLi, listWithin } from "./list_group.tsx"
import { lcListItem as listItem } from "./list_item.tsx"

const filled = (value: unknown) =>
  value != null &&
  value !== false &&
  value !== "" &&
  !(typeof value === "object" && Object.keys(value as object).length === 0)

/** A row that opens: a <details> on the row's surface whose summary is the row's item. */
function disclosure(title: Child, o: Attrs, attrs: Attrs, content?: Lazy): Html {
  const chevron = icon({
    name: "chevron-down",
    variant: "mini",
    data: { slot: "collapsible-indicator" },
  })
  const defaults = {
    class: "lc-list-row lc-list-row--padding-none lc-collapsible",
    open: o.open,
    data: { slot: "list-row" },
  }
  return listLi(attrs, (row) => (
    <details {...attributes(defaults, row)}>
      {listItem(
        {
          title,
          subtitle: o.subtitle,
          icon: o.icon,
          tone: o.tone,
          as: "summary",
          data: { slot: "collapsible-summary" },
        } as never,
        chevron,
      )}
      <div data-slot="collapsible-content">{listWithin(false, content)}</div>
    </details>
  ))
}

/** With a title, the row lays out icon:, the title and subtitle, then the content as its trailing content. Without one, the content is the whole row. */
export function lcListRow(props: ListRowProps & { title?: Child } = {}, content?: Lazy): Html {
  const { title, ...given } = props
  const [options, attrs] = parse("list_row", "lc_list_row", given)
  const {
    subtitle,
    icon: glyph,
    href,
    link_attributes: linkAttributes,
    padding,
    tone,
    collapsible,
    open,
    as,
  } = options
  if (collapsible && (!present(title) || href || as !== "div"))
    throw new TypeError(
      "collapsible: is a titled row's disclosure; give it a title, and no href: or as:",
    )
  if (open && !collapsible) throw new TypeError("open: is for a collapsible row")
  if (filled(linkAttributes) && (!present(title) || !href))
    throw new TypeError(
      "link_attributes: are for a titled row's link; a row with no title is the link, so pass them on the row",
    )
  if (collapsible)
    return disclosure(title as Child, { subtitle, icon: glyph, tone, open }, attrs, content)
  if (present(title))
    return listLi(attrs, (row) =>
      listItem(
        {
          title,
          subtitle,
          icon: glyph,
          link: href,
          link_attributes: linkAttributes,
          tone,
          as,
          ...(merge({ class: "lc-list-row", data: { slot: "list-row" } }, row) as Attrs),
        } as never,
        content,
      ),
    )
  if (href && as !== "div") throw new TypeError("a row with no title is the link itself; drop as:")
  const classes = lcClass(
    "lc-list-row",
    padding === "md" ? null : `padding-${padding}`,
    tone === "default" ? null : tone,
  )
  return listLi(attrs, (row) =>
    h(
      href ? "a" : as,
      attributes({ href, class: classes, data: { slot: "list-row" } }, row),
      listWithin(false, content),
    ),
  )
}
