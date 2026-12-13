/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { LcSectionHeaderProps } from "../generated/types.ts"
import { wrapper } from "../root.ts"

/** A heading row: its children sit at either end, and it keeps a control's height. */
export const LcSectionHeader = wrapper<LcSectionHeaderProps>("section_header", "LcSectionHeader")
