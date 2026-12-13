/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { EmptyStateProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { present } from "../support.tsx"
import { lcCard as card } from "./card.tsx"
import { lcHeading as heading } from "./heading.tsx"
import { lcIconBadge as iconBadge } from "./icon_badge.tsx"
import { lcText as textLine } from "./text.tsx"

/** The usual empty state: a round icon badge (or media), a heading and a line of muted text, then the content. */
export function lcEmptyState(props: EmptyStateProps = {}, extra?: Child): Html {
  const [{ title, text, icon, media, level, padding, variant }, rest] = parse(
    "empty_state",
    "lc_empty_state",
    props,
  )
  if (icon && media) throw new TypeError("Pass icon: or media:, not both")
  const lines = [
    present(title)
      ? heading({ level, size: "subheading", data: { slot: "empty-state-title" } }, title)
      : null,
    present(text)
      ? textLine({ size: "small", tone: "muted", data: { slot: "empty-state-description" } }, text)
      : null,
  ].filter((line) => line !== null)
  const content = [
    icon
      ? iconBadge({ icon, shape: "round", size: "lg", data: { slot: "empty-state-icon" } })
      : null,
    present(media) ? <div data-slot="empty-state-media">{media}</div> : null,
    lines.length ? <div data-slot="empty-state-heading">{lines}</div> : null,
    extra,
  ]
  const state = {
    class: lcClass("lc-empty-state", padding === "lg" ? null : `padding-${padding}`),
    data: { slot: "empty-state" },
  }
  if (variant !== "card") return <div {...attributes(state, rest)}>{content}</div>
  return card(rest, <div {...attributes(state)}>{content}</div>)
}
