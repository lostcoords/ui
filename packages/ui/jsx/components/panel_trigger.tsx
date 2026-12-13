/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, flat, merge } from "../attributes.ts"
import type {
  LcMenuTriggerAttributesProps,
  LcPopoverTriggerAttributesProps,
} from "../generated/types.ts"
import { h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { type PanelKind, WIRING } from "./panel.tsx"

function wired(id: string, kind: PanelKind, attributes: Attrs): Record<string, string> {
  lcLabel(id, "id")
  const wiring = WIRING[kind]
  return flat(
    merge({}, attributes, {
      aria: { haspopup: wiring.role, expanded: false, controls: id },
    }),
  )
}

/** The attributes that make an element of yours a trigger of a LcMenu rendered with trigger={false}, ready to spread. */
export function lcMenuTriggerAttributes(
  props: LcMenuTriggerAttributesProps,
): Record<string, string> {
  const { id, ...given } = props
  const [, rest] = parse("panel_trigger", "LcMenuTriggerAttributes", given)
  return wired(id, "menu", rest)
}

/** The same for an LcPopover rendered with trigger={false}. */
export function lcPopoverTriggerAttributes(
  props: LcPopoverTriggerAttributesProps,
): Record<string, string> {
  const { id, ...given } = props
  const [, rest] = parse("panel_trigger", "LcPopoverTriggerAttributes", given)
  return wired(id, "popover", rest)
}
