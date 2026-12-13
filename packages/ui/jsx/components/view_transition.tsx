/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { LcViewTransitionMetaTagProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** In the layout's <head>: the meta that lets a Turbo visit run inside a view transition. */
export function LcViewTransitionMetaTag(props: LcViewTransitionMetaTagProps): Html {
  const [{ crossfade }, rest] = parse("view_transition", "LcViewTransitionMetaTag", props)
  return (
    <meta
      {...attributes(
        {
          name: "view-transition",
          content: "same-origin",
          data: { lc_view_transition: crossfade ? "crossfade" : "named" },
        },
        rest,
      )}
    />
  )
}
