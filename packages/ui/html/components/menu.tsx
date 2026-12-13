/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { merge } from "../attributes.ts"
import type { MenuProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { type PanelBuilder, panel, panelTrigger } from "./panel.tsx"

/** A button that opens a menu of actions: the block's lc_menu_option, lc_menu_radio, lc_menu_checkbox and lc_menu_group. */
export function lcMenu(
  props: MenuProps,
  content?: Child | ((builder: PanelBuilder) => Child),
): Html {
  const [options, rest] = parse("menu", "lc_menu", props)
  const {
    id,
    label,
    align,
    side,
    trigger,
    trigger_variant: triggerVariant,
    trigger_size: triggerSize,
    icon,
    trigger_attributes: triggerAttributes,
    panel_attributes: panelAttributes,
  } = options
  return panel({
    id: id as string,
    label: label as string,
    kind: "menu",
    side,
    align,
    attributes: rest,
    panelAttributes: merge({ data: { slot: "menu" } }, panelAttributes),
    defaultTrigger: panelTrigger(
      label as string,
      trigger,
      icon as string,
      triggerVariant ?? null,
      triggerSize,
      true,
    ),
    triggerAttributes,
    content,
  })
}
