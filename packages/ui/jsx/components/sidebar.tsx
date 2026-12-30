/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import type { LcSidebarProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { pieceAttrs, rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { LcSheet } from "./sheet.tsx"

/** The same panel sits beside the workspace or moves into the drawer on a narrow screen. */
export function LcSidebar({ children, ...props }: LcSidebarProps): Html {
  const [options, rest] = parse("sidebar", "LcSidebar", props)
  const { id, label, panel, drawer } = options
  lcLabel(id, "id")
  lcLabel(label, "label")

  return (
    <div {...rootAttrs("sidebar", options, rest, { id, data: { controller: "lc-sidebar" } })}>
      {drawer ? <LcSheet id={`${id}-drawer`} edge="start" aria={{ label }} /> : null}
      <aside
        id={`${id}-panel`}
        aria-label={label}
        {...pieceAttrs("sidebar", "panel", options, null)}
      >
        {panel}
      </aside>
      <div {...pieceAttrs("sidebar", "workspace", options, null)}>{children}</div>
    </div>
  )
}
