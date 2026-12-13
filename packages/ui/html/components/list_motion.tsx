/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { ListMotionProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A list whose rows come, change and go through page refreshes, each with its own motion. */
export function lcListMotion(props: ListMotionProps = {}, content?: Child): Html {
  const [{ as, item }, rest] = parse("list_motion", "lc_list_motion", props)
  return h(
    as,
    attributes({ data: { lc_list_motion: item == null ? "" : String(item) } }, rest),
    content,
  )
}
