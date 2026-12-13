/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { LcLinkProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** An inline text link. Prose inside LcProse styles its links already. */
export function LcLink({ children, url, ...props }: LcLinkProps): Html {
  const [{ tone, size, stretch }, rest] = parse("link", "LcLink", props)
  if (!url) throw new TypeError("LcLink needs a url")
  const classes = lcClass(
    "lc-link",
    tone === "default" ? null : tone,
    size === "default" ? null : size,
    stretch ? "stretch" : null,
  )
  return (
    <a {...attributes({ class: classes, data: { slot: "link" } }, rest)} href={url}>
      {children}
    </a>
  )
}
