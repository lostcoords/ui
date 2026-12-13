/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { LcEmptyStateProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { present } from "../support.tsx"
import { LcCard } from "./card.tsx"
import { LcHeading } from "./heading.tsx"
import { LcIconBadge } from "./icon_badge.tsx"
import { LcText } from "./text.tsx"

/** The usual empty state: a round icon badge (or media), a heading and a line of muted text, then the content. */
export function LcEmptyState({ children, ...props }: LcEmptyStateProps): Html {
  const [{ title, text, icon, media, level, padding, variant }, rest] = parse(
    "empty_state",
    "LcEmptyState",
    props,
  )
  if (icon && media) throw new TypeError("LcEmptyState takes an icon or media, not both")
  const lines = [
    present(title) ? (
      <LcHeading level={level} size="subheading" data={{ slot: "empty-state-title" }}>
        {title}
      </LcHeading>
    ) : null,
    present(text) ? (
      <LcText size="small" tone="muted" data={{ slot: "empty-state-description" }}>
        {text}
      </LcText>
    ) : null,
  ].filter((line) => line !== null)
  const content = [
    icon ? (
      <LcIconBadge icon={icon} shape="round" size="lg" data={{ slot: "empty-state-icon" }} />
    ) : null,
    present(media) ? <div data-slot="empty-state-media">{media}</div> : null,
    lines.length ? <div data-slot="empty-state-heading">{lines}</div> : null,
    children,
  ]
  const state = {
    class: lcClass("lc-empty-state", padding === "lg" ? null : `padding-${padding}`),
    data: { slot: "empty-state" },
  }
  if (variant !== "card") return <div {...attributes(state, rest)}>{content}</div>
  return (
    <LcCard {...rest}>
      <div {...attributes(state)}>{content}</div>
    </LcCard>
  )
}
