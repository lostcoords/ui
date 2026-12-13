/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, merge } from "../attributes.ts"
import type { RatingProps } from "../generated/types.ts"
import { type Child, Fragment, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { t } from "../translate.ts"
import { lcFieldset as fieldset } from "./fieldset.tsx"
import { lcIcon as icon } from "./icon.tsx"

/** A number as Ruby prints a Float: 80 is 80.0. */
const rubyFloat = (number: number): string =>
  Number.isInteger(number) ? `${number}.0` : String(number)
const blank = (value: unknown) => value == null || value === "" || value === false

function ratingInput(
  name: string,
  value: unknown,
  label: Child,
  max: number,
  clearable: boolean,
  attrs: Record<string, unknown>,
): Html {
  lcLabel(label, "label")
  const checked = blank(value) ? null : /^[+-]?\d+$/.test(String(value)) ? Number(value) : null
  if (!blank(value) && !(checked !== null && checked >= 1 && checked <= max))
    throw new TypeError(
      `Invalid value: ${JSON.stringify(value)}. An input's rating is a whole number from 1 to ${max}`,
    )
  const radio = (itemValue: unknown, ariaLabel: string, on: boolean) => (
    <input
      type="radio"
      name={name}
      value={String(itemValue)}
      checked={on ? "checked" : null}
      class="lc-rating-input"
      aria-label={ariaLabel}
    />
  )
  const clear = clearable ? (
    <label data-slot="rating-clear">
      {radio("", t("lostcoords.ui.rating.clear"), checked === null)}
      {icon({ name: "x-mark", variant: "mini" })}
    </label>
  ) : null
  const stars = Array.from({ length: max }, (_, index) => (
    <label data-slot="rating-star">
      {radio(
        index + 1,
        t("lostcoords.ui.rating.star", { count: index + 1 }),
        checked === index + 1,
      )}
    </label>
  ))
  return fieldset(
    { legend: label, ...merge({ class: "lc-rating", data: { slot: "rating" } }, attrs) } as never,
    <span data-slot="rating-items">{[clear, stars]}</span>,
  )
}

function ratingDisplay(
  value: unknown,
  label: Child,
  max: number,
  attrs: Record<string, unknown>,
): Html {
  const rating = blank(value) || Number.isNaN(Number(value)) ? null : Number(value)
  if (rating === null || rating < 0 || rating > max)
    throw new TypeError(
      `Invalid value: ${JSON.stringify(value)}. A shown rating is a number from 0 to ${max}`,
    )
  const whole = Math.floor(rating)
  const part = rating - whole
  const fill = ((whole * 1.25 + (part > 0 ? 0.125 + part : 0)) / (max * 1.25)) * 100
  const shown = rating.toFixed(1).replace(/\.0$/, "")
  const defaults = {
    class: "lc-rating lc-rating--display",
    role: "img",
    aria: { label: blank(label) ? t("lostcoords.ui.rating.value", { value: shown, max }) : label },
    style: `--_lc-rating-max: ${max}; --_lc-rating-fill: ${rubyFloat(Math.round(fill * 100) / 100)}%`,
    data: { slot: "rating" },
  }
  return <span {...attributes(defaults, attrs)} />
}

/** Stars. With name: a fieldset of native radios, one per star; without it shows value:, filled to the fraction. */
export function lcRating(props: RatingProps = {}): Html {
  const [{ value, name, label, max, clearable }, rest] = parse("rating", "lc_rating", props)
  if (!(max > 0)) throw new TypeError(`Invalid max: ${max}. A rating has at least one star`)
  return name
    ? ratingInput(name, value, label, max, clearable, rest)
    : ratingDisplay(value, label, max, rest)
}
