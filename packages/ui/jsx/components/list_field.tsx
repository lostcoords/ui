/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { LcListFieldProps } from "../generated/types.ts"
import { Html, h } from "../jsx.ts"
import { pieceAttrs } from "../root.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { LcIcon } from "./icon.tsx"
import { listLi } from "./list_group.tsx"

/** A form row: a label column, then the children as the control. The row fills and shows the focus ring while a plain input inside it has focus. */
export function LcListField({ children, label, ...props }: LcListFieldProps): Html {
  const [options, rest] = parse("list_field", "LcListField", props)
  const { icon, id, variant, as } = options
  lcLabel(label, "label")
  if (id && as === "fieldset")
    throw new TypeError("LcListField: id labels one control; a fieldset is named by its legend")
  const inline = as === "span" ? "span" : "div"
  const glyph = icon ? icon instanceof Html ? icon : <LcIcon name={String(icon)} /> : null
  const text = [glyph, <span {...pieceAttrs("list_field", "text", options, null)}>{label}</span>]
  const labelTag = id ? (
    <label {...pieceAttrs("list_field", "label", options, null, { for: id })}>{text}</label>
  ) : (
    <span
      {...pieceAttrs("list_field", "label", options, null, {
        aria: { hidden: as === "fieldset" ? true : null },
      })}
    >
      {text}
    </span>
  )
  return listLi(rest, (row) => {
    const grid = h(
      inline,
      pieceAttrs("list_field", "grid", options, null),
      labelTag,
      children === undefined ? null : children,
    )
    const legend = as === "fieldset" ? <legend class="lc-sr-only">{label}</legend> : null
    return h(
      as,
      attributes(
        {
          class: [
            variant === "surface" ? "lc-list-row" : null,
            "lc-list-field",
            glyph ? "lc-list-field--icon" : null,
          ]
            .filter(Boolean)
            .join(" "),
          data: { slot: "list-field" },
        },
        row,
      ),
      legend,
      grid,
    )
  })
}
