/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { MenuGroupProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"

/** A labelled run of options inside a menu. Its options stay on the menu's columns. */
export function lcMenuGroup(props: MenuGroupProps, content?: Child): Html {
  const { label, ...given } = props
  const [{ id }, rest] = parse("menu_group", "lc_menu_group", given)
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
      {content}
    </div>
  )
}
