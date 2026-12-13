/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { ContainerProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** The page's width, centred. */
export function lcContainer(props: ContainerProps = {}, content?: Child): Html {
  const [{ size, as }, rest] = parse("container", "lc_container", props)
  return h(
    as,
    attributes({ class: lcClass("lc-container", size === "page" ? null : size) }, rest),
    content,
  )
}
