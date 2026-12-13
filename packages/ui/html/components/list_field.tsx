/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { ListFieldProps } from "../generated/types.ts"
import { type Child, Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { lcIcon as iconComponent } from "./icon.tsx"
import { type Lazy, listLi, listWithin } from "./list_group.tsx"

/** A form row: a label column, then the content as the control. The row fills and shows the focus ring while a :plain input inside it has focus. */
export function lcListField(props: ListFieldProps, content?: Lazy): Html {
  const { label, ...given } = props as ListFieldProps & { label?: Child }
  const [{ icon, id, variant, as }, rest] = parse("list_field", "lc_list_field", given)
  lcLabel(label, "label")
  if (id && as === "fieldset")
    throw new TypeError("id: labels one control; a fieldset is named by its legend")
  const inline = as === "span" ? "span" : "div"
  const glyph = icon ? (icon instanceof Html ? icon : iconComponent({ name: String(icon) })) : null
  const text = [glyph, <span data-slot="list-field-text">{label}</span>]
  const labelTag = id ? (
    <label for={id} data-slot="list-field-label">
      {text}
    </label>
  ) : (
    <span aria-hidden={as === "fieldset" ? "true" : null} data-slot="list-field-label">
      {text}
    </span>
  )
  return listLi(rest, (row) => {
    const grid = h(
      inline,
      { "data-slot": "list-field-grid" },
      labelTag,
      content === undefined ? null : listWithin(false, content),
    )
    const legend = as === "fieldset" ? <legend class="lc-sr-only">{label}</legend> : null
    return h(
      as,
      attributes(
        {
          class: [variant === "surface" ? "lc-list-row" : null, "lc-list-field"]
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
