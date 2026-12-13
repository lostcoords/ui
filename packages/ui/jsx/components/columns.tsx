/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { LcColumnsProps } from "../generated/types.ts"
import { wrapper } from "../root.ts"

/** Groups that flow into balanced columns, without breaking a group across two. */
export const LcColumns = wrapper<LcColumnsProps>("columns", "LcColumns")
