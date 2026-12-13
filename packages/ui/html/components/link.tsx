/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { LinkProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** An inline text link. Prose inside lc_prose styles its links already. */
export function lcLink(props: LinkProps, content?: Child): Html {
  const { url, ...given } = props
  const [{ tone, size, stretch }, rest] = parse("link", "lc_link", given)
  if (!url) throw new TypeError("lc_link needs a URL")
  const classes = lcClass(
    "lc-link",
    tone === "default" ? null : tone,
    size === "default" ? null : size,
    stretch ? "stretch" : null,
  )
  return (
    <a {...attributes({ class: classes, data: { slot: "link" } }, rest)} href={url}>
      {content}
    </a>
  )
}
