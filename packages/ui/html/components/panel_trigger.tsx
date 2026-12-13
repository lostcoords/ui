/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, flat, merge } from "../attributes.ts"
import type {
  MenuTriggerAttributesProps,
  PopoverTriggerAttributesProps,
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
      data: wiring.trigger,
    }),
  )
}

/** The attributes that make an element of yours a trigger of a menu rendered with trigger: false, ready to spread. */
export function lcMenuTriggerAttributes(props: MenuTriggerAttributesProps): Record<string, string> {
  const { id, ...given } = props
  const [, rest] = parse("panel_trigger", "lc_menu_trigger_attributes", given)
  return wired(id, "menu", rest)
}

/** The same for a popover rendered with trigger: false. */
export function lcPopoverTriggerAttributes(
  props: PopoverTriggerAttributesProps,
): Record<string, string> {
  const { id, ...given } = props
  const [, rest] = parse("panel_trigger", "lc_popover_trigger_attributes", given)
  return wired(id, "popover", rest)
}
