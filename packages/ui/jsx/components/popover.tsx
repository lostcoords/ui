/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { merge } from "../attributes.ts"
import type { LcPopoverProps, LcPopoverTriggerProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { part, scoped } from "../support.tsx"
import { panel, panelTrigger } from "./panel.tsx"

/** A button that opens a small panel of free content beside it: a short form, a few settings. */
function Popover({ children, ...props }: LcPopoverProps): Html {
  const [options, rest] = parse("popover", "LcPopover", props)
  const {
    id,
    label,
    title,
    align,
    side,
    trigger,
    triggerVariant,
    triggerSize,
    icon,
    triggerAttributes,
    panelAttributes,
    hover,
  } = options
  return panel({
    owner: "LcPopover",
    id: id as string,
    label: label as string,
    title: title ? String(title) : null,
    kind: "popover",
    side,
    align,
    attributes: rest,
    panelAttributes: merge({ data: { slot: "popover" } }, panelAttributes),
    defaultTrigger: panelTrigger(
      label as string,
      trigger,
      icon as string,
      triggerVariant ?? null,
      triggerSize,
    ),
    triggerAttributes,
    hostData: hover ? { lc_popover_hover: "" } : undefined,
    content: children,
  })
}

export const LcPopover = Object.assign(scoped(Popover), {
  Trigger: part<LcPopoverTriggerProps>("LcPopover", "Trigger"),
})
