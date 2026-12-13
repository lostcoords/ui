/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, flat, lcClass, merge } from "../attributes.ts"
import type { SelectProps } from "../generated/types.ts"
import { type Child, Fragment, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { controlAttributes } from "./field.tsx"

type Choices = readonly (string | number | readonly [Child, unknown])[] | Record<string, unknown>

/** Rails' options_for_select for a flat list: strings, [text, value] pairs or a hash of text to value; value marks the selected ones. */
function optionsForSelect(choices: Choices, value: unknown): Html {
  const selected = ([] as unknown[]).concat(value ?? []).map(String)
  const pairs = Array.isArray(choices)
    ? choices.map((choice) => (Array.isArray(choice) ? choice : [choice, choice]))
    : Object.entries(choices)
  return (
    <>
      {pairs.map(([text, optionValue]) => (
        <option
          value={String(optionValue)}
          selected={selected.includes(String(optionValue)) ? "selected" : null}
        >
          {text as Child}
        </option>
      ))}
    </>
  )
}

/** The span around a <select>, with box's attributes. */
export function selectWrapper(
  size: unknown,
  box: Attrs,
  select: Attrs,
  render: (select: Attrs) => Child,
): Html {
  const list = select.multiple || Number(select.size) > 1
  return (
    <span
      {...attributes(
        {
          class: lcClass("lc-select", size, list ? "list" : null),
          data: { slot: "select-wrapper" },
        },
        box,
      )}
    >
      {render(select)}
    </span>
  )
}

/** A native select, outlined like lc_input, in a span that draws its chevron. The content is the <option>s, or choices are. */
export function lcSelect(props: SelectProps = {}, content?: Child): Html {
  if (Number.isInteger(props.size))
    throw new TypeError(
      `lc_select size: is its height, :sm, :md or :lg; the rows of a list are input_attributes: { size: ${props.size} }`,
    )
  const { choices, ...given } = props as SelectProps & { choices?: Choices }
  const [
    { name, value, prompt, include_blank: includeBlank, size, input_attributes: inputAttributes },
    rest,
  ] = parse("select", "lc_select", given)
  const options = content ?? optionsForSelect(choices ?? [], value)
  const blank = includeBlank ? (
    <option value="" label={includeBlank === true ? " " : null}>
      {includeBlank === true ? null : includeBlank}
    </option>
  ) : null
  const body = [prompt ? <option value="">{prompt}</option> : null, blank, options]
  const [box, control] = controlAttributes(rest, "select", inputAttributes)
  return selectWrapper(size, box, merge({ name, data: { slot: "select" } }, control), (attrs) => (
    <select {...flat(attrs)}>{body}</select>
  ))
}
