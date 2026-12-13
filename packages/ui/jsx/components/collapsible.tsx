/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type { LcCollapsibleProps, LcCollapsibleSummaryProps } from "../generated/types.ts"
import { type Child, type Html, h, nothing } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, part, present, scoped } from "../support.tsx"
import { LcIcon } from "./icon.tsx"

/** What LcCollapsible collects: Summary renders your own summary content instead of title. */
const collapsibleParts = (summary: { content: Child; attributes: Attrs }) => ({
  Summary: ({ children, ...props }: LcCollapsibleSummaryProps): Html => {
    const [, rest] = parse("collapsible", "Summary", props)
    summary.content = children
    summary.attributes = rest
    return nothing
  },
})

/** A <details> that eases open and shut. Its children are the content; a `<LcCollapsible.Summary>` replaces title. */
function Collapsible({ children, ...props }: LcCollapsibleProps): Html {
  const [options, rest] = parse("collapsible", "LcCollapsible", props)
  const {
    title,
    open,
    variant,
    indicator,
    indicatorPosition: position,
    summaryAttributes,
    group,
  } = options
  if (position === "start" && indicator !== "chevron")
    throw new TypeError(
      'LcCollapsible: indicatorPosition places the chevron; pass indicator="chevron"',
    )
  const parts = { content: null as Child, attributes: {} as Attrs }
  const body =
    children == null ? null : collect(children, "LcCollapsible", collapsibleParts(parts)).content
  const summary =
    parts.content ?? (present(title) ? <span data-slot="collapsible-title">{title}</span> : null)
  if (!present(summary)) throw new TypeError("LcCollapsible needs a title or a Summary")
  const chevron =
    indicator === "chevron" ? (
      <LcIcon name="chevron-down" variant="mini" data={{ slot: "collapsible-indicator" }} />
    ) : null
  const start = position === "start"
  const classes = [
    variant === "card" ? "lc-card" : null,
    lcClass("lc-collapsible", indicator === "marker" ? null : indicator, start ? "start" : null),
  ]
  return (
    <details
      {...attributes(
        {
          class: classes,
          open,
          name: group ? group : null,
          data: { slot: "collapsible" },
        },
        rest,
      )}
    >
      <summary
        {...attributes(
          merge({ data: { slot: "collapsible-summary" } }, summaryAttributes),
          parts.attributes,
        )}
      >
        {start ? [chevron, summary] : [summary, chevron]}
      </summary>
      <div data-slot="collapsible-content">{body}</div>
    </details>
  )
}

export const LcCollapsible = Object.assign(scoped(Collapsible), {
  Summary: part<LcCollapsibleSummaryProps>("LcCollapsible", "Summary"),
})
