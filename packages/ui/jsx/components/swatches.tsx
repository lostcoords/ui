/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { LcSwatchesProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"

/** A group of colours to pick one from: round swatches that are native radios. */
export function LcSwatches(props: LcSwatchesProps): Html {
  const [{ label, name, colors, value, inks, avatarUpload }, rest] = parse(
    "swatches",
    "LcSwatches",
    props,
  )
  lcLabel(label, "label")
  const items = Object.entries(colors).map(([title, color]) => (
    <label
      class="lc-swatch"
      title={title}
      style={`--_lc-swatch-color: ${color}`}
      data-slot="swatch"
    >
      <input
        {...attributes({
          type: "radio",
          name,
          value: color,
          checked: color === value,
          class: "lc-sr-only",
          aria: { label: title },
          data: {
            lc_avatar_ink: inks[title],
            action: avatarUpload ? "lc-avatar-upload#color" : null,
          },
        })}
      />
    </label>
  ))
  return (
    <div
      {...attributes(
        { class: "lc-swatches", role: "radiogroup", aria: { label }, data: { slot: "swatches" } },
        rest,
      )}
    >
      {items}
    </div>
  )
}
