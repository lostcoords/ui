/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { SectionHeaderProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A heading row: its children sit at either end, and it keeps a control's height. */
export function lcSectionHeader(props: SectionHeaderProps = {}, content?: Child): Html {
  const [{ as }, rest] = parse("section_header", "lc_section_header", props)
  return h(as, attributes({ class: "lc-section-header" }, rest), content)
}
