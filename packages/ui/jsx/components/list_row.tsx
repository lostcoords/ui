/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, merge } from "../attributes.ts"
import type { LcListRowProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { rootAttrs, rootDefaults } from "../root.ts"
import { parse } from "../spec.ts"
import { present } from "../support.tsx"
import { LcIcon } from "./icon.tsx"
import { listLi } from "./list_group.tsx"
import { LcListItem } from "./list_item.tsx"

const filled = (value: unknown) =>
  value != null &&
  value !== false &&
  value !== "" &&
  !(typeof value === "object" && Object.keys(value as object).length === 0)

/** A row that opens: a <details> on the row's surface whose summary is the row's item. */
function disclosure(title: Child, o: Attrs, attrs: Attrs, content?: Child): Html {
  const defaults = { class: "lc-collapsible", open: o.open }
  return listLi(attrs, (row) => (
    <details {...rootAttrs("list_row", { padding: "none" }, row, defaults)}>
      <LcListItem
        title={title}
        subtitle={o.subtitle as Child}
        icon={o.icon as never}
        tone={o.tone as never}
        as="summary"
        data={{ slot: "collapsible-summary" }}
      >
        <LcIcon name="chevron-down" variant="mini" data-slot="collapsible-indicator" />
      </LcListItem>
      <div data-slot="collapsible-content">{content}</div>
    </details>
  ))
}

/** With a title, the row lays out icon, the title and subtitle, then the children as its trailing content. Without one, the children are the whole row. */
export function LcListRow({ children, title, ...props }: LcListRowProps): Html {
  const [options, attrs] = parse("list_row", "LcListRow", props)
  const { subtitle, icon: glyph, href, linkAttributes, tone, collapsible, open, as } = options
  if (collapsible && (!present(title) || href || as !== "div"))
    throw new TypeError(
      "LcListRow: collapsible is a titled row's disclosure; give it a title, and no href or as",
    )
  if (open && !collapsible) throw new TypeError("LcListRow: open is for a collapsible row")
  if (filled(linkAttributes) && (!present(title) || !href))
    throw new TypeError(
      "LcListRow: linkAttributes are for a titled row's link; a row with no title is the link, so pass them on the row",
    )
  if (collapsible)
    return disclosure(title as Child, { subtitle, icon: glyph, tone, open }, attrs, children)
  if (present(title))
    return listLi(attrs, (row) => (
      <LcListItem
        title={title}
        subtitle={subtitle}
        icon={glyph}
        link={href}
        linkAttributes={linkAttributes}
        tone={tone}
        as={as}
        {...(merge(rootDefaults("list_row", {}), row) as Attrs)}
      >
        {children}
      </LcListItem>
    ))
  if (href && as !== "div")
    throw new TypeError("LcListRow: a row with no title is the link itself; drop as")
  return listLi(attrs, (row) =>
    h(href ? "a" : as, rootAttrs("list_row", options, row, { href }), children),
  )
}
