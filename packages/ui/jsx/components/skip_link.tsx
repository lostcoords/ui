/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { LcSkipLinkProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** The first focusable element on a page; it stays hidden until it receives keyboard focus. */
export function LcSkipLink(props: LcSkipLinkProps): Html {
  const { target = "#main", ...given } = props
  const [{ label }, rest] = parse("skip_link", "LcSkipLink", given)
  return (
    <a {...attributes({ class: "lc-skip-link", data: { slot: "skip-link" } }, rest)} href={target}>
      {label}
    </a>
  )
}
