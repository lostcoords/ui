/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { type Attrs, normalizeAttributes } from "../attributes.ts"
import type { LcAvatarProps } from "../generated/types.ts"
import { type Child, Fragment, type Html, h } from "../jsx.ts"
import { pieceAttrs, rootAttrs } from "../root.ts"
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
  const [options, rest] = parse("avatar", "LcAvatar", given)
  const { initials, src, color, size: sized, as } = options
  const [size, sizeStyle] = lcSize("--lc-avatar-size", sized)
  const style =
    [sizeStyle, color ? `--lc-avatar-bg: ${color}` : null].filter(Boolean).join("; ") || null
  const named = filled((normalizeAttributes(rest).aria as Attrs | undefined)?.label) || filled(name)
  if (as === "button" && !named) throw new TypeError('LcAvatar as="button" needs a name')
  const mark =
    children != null
      ? children
      : (initials ?? (filled(src) && !filled(name) ? null : initialsOf(name)))
  const body = (
    <>
      {present(mark as Child) ? (
        <span
          {...pieceAttrs("avatar", "initials", options, null, {
            aria: { hidden: named ? true : null },
          })}
        >
          {mark as Child}
        </span>
      ) : null}
      {src ? (
        <img
          {...pieceAttrs("avatar", "image", options, null, { alt: "", decoding: "async" }, { src })}
        />
      ) : null}
    </>
  )
  const root = rootAttrs(
    "avatar",
    { ...options, size },
    rest,
    as === "button"
      ? { style, type: "button", aria: { label: name } }
      : { style, role: named ? "img" : null, aria: { label: filled(name) ? name : null } },
  )
  return as === "button" ? <button {...root}>{body}</button> : <span {...root}>{body}</span>
}
