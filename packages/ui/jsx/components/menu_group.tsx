/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { LcMenuGroupProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"

/** A labelled run of options inside a menu. Its options stay on the menu's columns. */
export function LcMenuGroup({ children, label, ...props }: LcMenuGroupProps): Html {
  const [{ id }, rest] = parse("menu_group", "LcMenuGroup", props)
  lcLabel(label, "label")
  lcLabel(id, "id")
  return (
    <div
      {...attributes({ data: { slot: "menu-group" } }, rest, {
        id: id as string,
        role: "group",
        aria: { labelledby: `${id}-label` },
      })}
    >
      <div id={`${id}-label`} role="presentation" data-slot="menu-group-label">
        {label}
      </div>
      {children}
    </div>
  )
}
