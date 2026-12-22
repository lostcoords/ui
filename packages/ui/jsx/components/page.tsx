/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { LcPageProps } from "../generated/types.ts"
import { wrapper } from "../root.ts"

/** A shared page frame with a layout for its contents. */
export const LcPage = wrapper<LcPageProps>("page", "LcPage")
