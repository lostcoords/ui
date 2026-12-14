/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import colors from "../../icons/badge-colors.json" with { type: "json" }
import icons from "../../icons/icons.json" with { type: "json" }
import type { LcBadgeProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"
import { LcIcon } from "./icon.tsx"

function iconAttributes(icon: string | null | undefined, tone: string) {
  if (!icon) return {}
  const data = { "badge-icon": icon }
  if (tone !== "default" || !Object.hasOwn(colors, icon)) return { data }
  const [light, dark, paper] = colors[icon as keyof typeof colors]
  const style = `--_lc-badge-light: ${light}; --_lc-badge-dark: ${dark}`
  return {
    data,
    class: "lc-badge--tinted",
    style: paper ? `${style}; --_lc-badge-paper: ${paper}` : style,
  }
}

/** A short label for a status or a count. Text content truncates; Html renders as it is. */
export function LcBadge({ children, ...props }: LcBadgeProps): Html {
  const [options, rest] = parse("badge", "LcBadge", props)
  if (options.inline) options.shape ??= "round"
  const { icon } = options
  const body =
    typeof children === "string" || children == null ? (
      <span data-slot="badge-label">{children}</span>
    ) : (
      children
    )
  return (
    <span {...rootAttrs("badge", options, rest, iconAttributes(icon, options.tone))}>
      {icon != null && (
        <LcIcon
          name={icon}
          variant={Object.hasOwn(icons.icons.micro, icon) ? "micro" : "mini"}
          aria={{ hidden: true }}
        />
      )}
      {body}
    </span>
  )
}
