/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { merge } from "../attributes.ts"
import type { LcMenuProps, LcPopoverTriggerProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { part, scoped } from "../support.tsx"
import { panel, panelTrigger } from "./panel.tsx"

/** A button that opens a menu of actions: its LcMenuOption, LcMenuRadio, LcMenuCheckbox and LcMenuGroup. */
function Menu({ children, ...props }: LcMenuProps): Html {
  const [options, rest] = parse("menu", "LcMenu", props)
  const {
    id,
    label,
    align,
    side,
    trigger,
    triggerVariant,
    triggerSize,
    icon,
    triggerAttributes,
    panelAttributes,
  } = options
  return panel({
    owner: "LcMenu",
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
    content: children,
  })
}

export const LcMenu = Object.assign(scoped(Menu), {
  Trigger: part<LcPopoverTriggerProps>("LcMenu", "Trigger"),
})
