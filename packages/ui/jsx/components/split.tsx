/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { LcSplitProps } from "../generated/types.ts"
import { wrapper } from "../root.ts"

/** A main column and an aside: one column on small screens, and from lg a flexible main beside an aside of fixed width. */
export const LcSplit = wrapper<LcSplitProps>("split", "LcSplit")
