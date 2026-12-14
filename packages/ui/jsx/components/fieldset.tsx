/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, merge } from "../attributes.ts"
import type { LcFieldsetProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { pieceAttrs, rootDefaults } from "../root.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { fieldMessages, messages } from "./field.tsx"

/** Names a group of controls that no single label can: toggles, a picker, several inputs. The legend's slot follows the fieldset's. */
export function LcFieldset({ children, ...props }: LcFieldsetProps): Html {
  const [options, rest] = parse("fieldset", "LcFieldset", props)
  const { legend, id, hint, error, skipIf } = options
  lcLabel(legend, "legend")
  const errors = messages(error)
  const described =
    [id && hint ? `${id}-hint` : null, id && errors.length ? `${id}-error` : null]
      .filter(Boolean)
      .join(" ") || null
  const merged = merge(
    rootDefaults("fieldset", options, {
      id,
      aria: { describedby: described },
      data: { invalid: errors.length ? true : null, lc_skip_if: skipIf },
    }),
    rest,
  )
  const slot = (merged.data as Record<string, unknown> | undefined)?.slot
  return (
    <fieldset {...attributes(merged)}>
      <legend
        {...pieceAttrs("field", "label", options, null, { data: { slot: `${slot}-legend` } })}
      >
        {legend}
      </legend>
      {children}
      {fieldMessages(id, hint, errors)}
    </fieldset>
  )
}
