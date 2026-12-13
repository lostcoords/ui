/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass, merge } from "../attributes.ts"
import type { LcTextareaProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { controlAttributes } from "./field.tsx"
import { autofocusMark, charCountControl, charCounted } from "./input.tsx"

/** A textarea. The text is the children or value. */
export function LcTextarea({ children, ...props }: LcTextareaProps): Html {
  const [{ name, value, autogrow, charCount, focusOnLoad }, rest] = parse(
    "textarea",
    "LcTextarea",
    props,
  )
  if (children != null && value != null)
    throw new TypeError("LcTextarea: pass the text as children or value, not both")
  const text = children ?? value
  const control = {
    name,
    class: lcClass("lc-textarea", autogrow ? "autogrow" : null),
    data: { slot: "textarea", lc_autofocus: autofocusMark(focusOnLoad) },
  }
  // Rails writes a newline first, which the browser drops: the text may start with one.
  const area = (attrs: Record<string, unknown>) => (
    <textarea {...attributes(attrs)}>
      {"\n"}
      {text}
    </textarea>
  )
  if (!charCount) return area(merge(control, rest))
  const [box, own] = controlAttributes(rest, "textarea")
  const counted = charCountControl(merge(control, own))
  return charCounted(counted.output, area(counted.control), box, text, counted.control.maxlength)
}
