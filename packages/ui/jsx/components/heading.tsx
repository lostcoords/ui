/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, classNames, lcClass } from "../attributes.ts"
import type { LcHeadingProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

const BREAKPOINTS = ["sm", "md", "lg"]
const SIZES = ["heading", "display", "title", "subheading"]

/** sizeFrom={{ sm: "title" }} is the class lc-heading--sm-title, which sets the role from sm up. */
function headingSizes(sizeFrom: Record<string, unknown> | null | undefined): string[] {
  return Object.entries(sizeFrom ?? {}).map(([breakpoint, size]) => {
    if (!BREAKPOINTS.includes(breakpoint))
      throw new TypeError(
        `LcHeading: invalid sizeFrom key ${JSON.stringify(breakpoint)}. Expected one of: ${BREAKPOINTS.map((name) => JSON.stringify(name)).join(", ")}`,
      )
    if (!SIZES.includes(String(size)))
      throw new TypeError(
        `LcHeading: invalid sizeFrom value ${JSON.stringify(size)}. Expected one of: ${SIZES.map((name) => JSON.stringify(name)).join(", ")}`,
      )
    return `lc-heading--${breakpoint}-${size}`
  })
}

/** A heading. */
export function LcHeading({ children, ...props }: LcHeadingProps): Html {
  const [{ level, size, sizeFrom, tone, anchor, as }, rest] = parse("heading", "LcHeading", props)
  const id = rest.id == null ? "" : String(rest.id)
  const target = anchor === true ? id : anchor ? String(anchor) : null
  if (anchor === true && !target) throw new TypeError("LcHeading: anchor needs an id")
  const content = target ? (
    <a href={`#${target}`} class="lc-anchor" data-slot="heading-anchor">
      {children}
    </a>
  ) : (
    children
  )
  const classes = classNames(
    lcClass("lc-heading", size === "heading" ? null : size, tone === "default" ? null : tone),
    ...headingSizes(sizeFrom),
    anchor === true ? "lc-anchor-target" : null,
  )
  return h(as || `h${level}`, attributes({ class: classes }, rest), content)
}
