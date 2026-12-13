/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass, merge } from "../attributes.ts"
import type { TextareaProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { controlAttributes } from "./field.tsx"
import { autofocusMark, charCountControl, charCounted } from "./input.tsx"

/** A textarea. The text is content, value: or a block. */
export function lcTextarea(
  props: TextareaProps & { content?: Child } = {},
  block?: Child | (() => Child),
): Html {
  const { content, ...given } = props
  const [{ name, value, autogrow, char_count: charCount, focus_on_load: focusOnLoad }, rest] =
    parse("textarea", "lc_textarea", given)
  if (content != null && value != null)
    throw new TypeError("pass the text as content or value:, not both")
  const text =
    block !== undefined ? (typeof block === "function" ? block() : block) : (content ?? value)
  const control = {
    name,
    class: lcClass("lc-textarea", autogrow ? "autogrow" : null),
    data: { slot: "textarea", lc_autofocus: autofocusMark(focusOnLoad) },
  }
  // Rails writes a newline first, which the browser drops: the text may start with one.
  const area = (attrs: Record<string, unknown>) => (
    <textarea {...attributes(attrs)}>
      {"\n"}
      {text as Child}
    </textarea>
  )
  if (!charCount) return area(merge(control, rest))
  const [box, own] = controlAttributes(rest, "textarea")
  const counted = charCountControl(merge(control, own))
  return charCounted(counted.output, area(counted.control), box, text, counted.control.maxlength)
}
