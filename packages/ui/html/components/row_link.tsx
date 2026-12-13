/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { RowLinkProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A row or tile that opens something: a link with an href, else a button. */
export function lcRowLink(props: RowLinkProps = {}, content?: Child): Html {
  const { href, ...given } = props
  const [{ current, pressed, bleed, as: tag }, rest] = parse("row_link", "lc_row_link", given)
  const as = tag ?? (href ? "a" : "button")
  if (href && as !== "a") throw new TypeError("href needs as: :a")
  if (as === "a" && !href) throw new TypeError("as: :a needs an href")
  if (current && as !== "a")
    throw new TypeError("current: marks a link; a button row takes pressed:")
  if (pressed != null && as !== "button")
    throw new TypeError("pressed: marks a button; a link row takes current:")
  if (content == null) throw new TypeError("a row link needs a block")
  // current: :auto asks the request for the page; a renderer without one marks nothing.
  const mark = current === "auto" ? null : current
  const state = { pressed, current: mark === true ? "true" : mark ? String(mark) : null }
  const defaults = {
    href,
    type: as === "button" ? "button" : null,
    class: lcClass("lc-row-link", bleed ? "bleed" : null),
    aria: state,
    data: { slot: "row-link" },
  }
  return h(as, attributes(defaults, rest), content)
}
