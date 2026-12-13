/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { merge } from "../attributes.ts"
import type { PopoverProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { type PanelBuilder, panel, panelTrigger } from "./panel.tsx"

/** A button that opens a small panel of free content beside it: a short form, a few settings. */
export function lcPopover(
  props: PopoverProps,
  content?: Child | ((builder: PanelBuilder) => Child),
): Html {
  const [options, rest] = parse("popover", "lc_popover", props)
  const {
    id,
    label,
    title,
    align,
    side,
    trigger,
    trigger_variant: triggerVariant,
    trigger_size: triggerSize,
    icon,
    trigger_attributes: triggerAttributes,
    panel_attributes: panelAttributes,
    hover,
  } = options
  return panel({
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
    content,
  })
}
