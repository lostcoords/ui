/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { ViewTransitionMetaTagProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** In the layout's <head>: the meta that lets a Turbo visit run inside a view transition. */
export function lcViewTransitionMetaTag(props: ViewTransitionMetaTagProps = {}): Html {
  const [{ crossfade }, rest] = parse("view_transition", "lc_view_transition_meta_tag", props)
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
