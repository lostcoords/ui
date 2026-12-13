/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { LcLinkProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"

/** An inline text link. Prose inside LcProse styles its links already. */
export function LcLink({ children, url, ...props }: LcLinkProps): Html {
  const [options, rest] = parse("link", "LcLink", props)
  if (!url) throw new TypeError("LcLink needs a url")
  return (
    <a {...rootAttrs("link", options, rest)} href={url}>
      {children}
    </a>
  )
}
