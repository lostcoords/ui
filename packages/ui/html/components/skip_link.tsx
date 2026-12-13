/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { SkipLinkProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** The first focusable element on a page; it stays hidden until it receives keyboard focus. */
export function lcSkipLink(props: SkipLinkProps = {}): Html {
  const { target = "#main", ...given } = props
  const [{ label }, rest] = parse("skip_link", "lc_skip_link", given)
  return (
    <a {...attributes({ class: "lc-skip-link", data: { slot: "skip-link" } }, rest)} href={target}>
      {label}
    </a>
  )
}
