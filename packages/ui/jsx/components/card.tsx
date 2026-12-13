/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { LcCardProps } from "../generated/types.ts"
import { wrapper } from "../root.ts"

/** A surface. It stacks its children with the same inset it pads with. */
export const LcCard = wrapper<LcCardProps>("card", "LcCard")
