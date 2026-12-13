/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, flat, lcClass, merge } from "../attributes.ts"
import type { LcAvatarProps } from "../generated/types.ts"
import { type Child, Fragment, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcSize, present } from "../support.tsx"

const LATIN = /^\p{Script=Latin}\p{M}*$/u

/** The first two Latin letters in capitals, the first character of another script, or ?. */
function initialsOf(name: unknown): string {
  const letters = [...new Intl.Segmenter().segment(String(name ?? "").trim())]
    .slice(0, 2)
    .map((part) => part.segment)
  if (letters.length === 0) return "?"
  if (!LATIN.test(letters[0] as string)) return letters[0] as string
  const latin: string[] = []
  for (const letter of letters)
    if (LATIN.test(letter)) latin.push(letter)
    else break
  return latin.join("").toUpperCase()
}

const filled = (value: unknown) =>
  typeof value === "string" ? value.trim() !== "" : value != null && value !== false

/** A person's mark: name gives the accessible name and the initials; children render anything else. */
export function LcAvatar({ children, name, ...given }: LcAvatarProps): Html {
  const [{ initials, src, color, size: sized, ring, as, imageAttributes }, rest] = parse(
    "avatar",
    "LcAvatar",
    given,
  )
  const [size, sizeStyle] = lcSize("--lc-avatar-size", sized)
  const style =
    [sizeStyle, color ? `--lc-avatar-bg: ${color}` : null].filter(Boolean).join("; ") || null
  const defaults = {
    class: lcClass(
      "lc-avatar",
      size === "md" ? null : size,
      color ? "color" : null,
      ring ? "ring" : null,
    ),
    style,
    data: { slot: "avatar" },
  }
  const label = (merge(defaults, rest).aria as Record<string, unknown> | undefined)?.label
  const named = filled(label) || filled(name)
  const mark =
    children != null
      ? children
      : (initials ?? (filled(src) && !filled(name) ? null : initialsOf(name)))
  const body = (
    <>
      {present(mark as Child) ? (
        <span
          {...flat({ aria: { hidden: named ? true : null }, data: { slot: "avatar-initials" } })}
        >
          {mark as Child}
        </span>
      ) : null}
      {src ? (
        <img
          {...flat(
            merge({ alt: "", decoding: "async", data: { slot: "avatar-image" } }, imageAttributes, {
              src,
            }),
          )}
        />
      ) : null}
    </>
  )
  if (as === "button") {
    if (!named) throw new TypeError('LcAvatar as="button" needs a name')
    return (
      <button {...attributes({ ...defaults, type: "button", aria: { label: name } }, rest)}>
        {body}
      </button>
    )
  }
  return (
    <span
      {...attributes(
        { ...defaults, role: named ? "img" : null, aria: { label: filled(name) ? name : null } },
        rest,
      )}
    >
      {body}
    </span>
  )
}
