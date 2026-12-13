/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { LcRowLinkProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"

/** A row or tile that opens something: a link with an href, else a button. */
export function LcRowLink({ children, ...props }: LcRowLinkProps): Html {
  const { href, ...given } = props
  const [options, rest] = parse("row_link", "LcRowLink", given)
  const { current, pressed, as: tag } = options
  const as = tag ?? (href ? "a" : "button")
  if (href && as !== "a") throw new TypeError('LcRowLink: href needs as="a"')
  if (as === "a" && !href) throw new TypeError('LcRowLink: as="a" needs an href')
  if (current && as !== "a")
    throw new TypeError("LcRowLink: current marks a link; a button row takes pressed")
  if (pressed != null && as !== "button")
    throw new TypeError("LcRowLink: pressed marks a button; a link row takes current")
  if (children == null) throw new TypeError("LcRowLink needs children")
  // current="auto" asks the request for the page; a renderer without one marks nothing.
  const mark = current === "auto" ? null : current
  const state = { pressed, current: mark === true ? "true" : mark ? String(mark) : null }
  const defaults = {
    href,
    type: as === "button" ? "button" : null,
    aria: state,
  }
  return h(as, rootAttrs("row_link", options, rest, defaults), children)
}
