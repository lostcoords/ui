/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type { CollapsibleProps, CollapsibleSummaryPartProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { captureContent, present } from "../support.tsx"
import { lcIcon } from "./icon.tsx"

type Lazy = Child | (() => Child)

/** The builder lc_collapsible yields: summary renders your own summary content instead of title:. */
export class CollapsibleBuilder {
  summaryContent: Child = null
  summaryAttributes: Attrs = {}

  /** Records the summary; lcCollapsible renders it before the content. */
  summary = (props: CollapsibleSummaryPartProps = {}, content?: Lazy): null => {
    this.summaryContent = typeof content === "function" ? content() : content
    this.summaryAttributes = props
    return null
  }
}

/** A <details> that eases open and shut. */
export function lcCollapsible(
  props: CollapsibleProps,
  content?: Child | ((builder: CollapsibleBuilder) => Child),
): Html {
  const [options, rest] = parse("collapsible", "lc_collapsible", props)
  const {
    title,
    open,
    variant,
    indicator,
    indicator_position: position,
    summary_attributes: summaryAttributes,
    group,
  } = options
  if (position === "start" && indicator !== "chevron")
    throw new TypeError("indicator_position: places the chevron; pass indicator: :chevron")
  const parts = new CollapsibleBuilder()
  const body = content == null ? null : captureContent(content, parts)
  const summary =
    parts.summaryContent ??
    (present(title) ? <span data-slot="collapsible-title">{title}</span> : null)
  if (!present(summary)) throw new TypeError("lc_collapsible needs a title: or a summary part")
  const chevron =
    indicator === "chevron"
      ? lcIcon({
          name: "chevron-down",
          variant: "mini",
          data: { slot: "collapsible-indicator" },
        })
      : null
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
          parts.summaryAttributes,
        )}
      >
        {start ? [chevron, summary] : [summary, chevron]}
      </summary>
      <div data-slot="collapsible-content">{body}</div>
    </details>
  )
}
