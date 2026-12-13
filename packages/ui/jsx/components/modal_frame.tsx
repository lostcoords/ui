/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { LcModalFrameProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"

/**
 * The element dialogs load into over whatever page is showing: a link or button with
 * `hx-get="/settings" hx-target="#modal"` swaps the dialog in (an LcDialog or LcSheet with `open`), and it
 * opens as it arrives. Render it once, near the end of the body. (Rails' `lc_modal_frame` is a Turbo frame.)
 */
export function LcModalFrame({ children, ...props }: LcModalFrameProps): Html {
  const [{ id }, rest] = parse("modal_frame", "LcModalFrame", props)
  lcLabel(id, "id")
  return <div {...attributes({}, rest, { id, data: { lc_modal_frame: "" } })}>{children}</div>
}
