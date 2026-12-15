/** @jsx h */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { LcImageProps } from "../generated/types.ts"
import { hostOf } from "../host.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

const sized = (value: unknown): boolean =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0

/** An image whose dimensions reserve its space before the asset loads. */
export function LcImage({ source, host, ...props }: LcImageProps): Html {
  const [{ alt, width, height, variant }, rest] = parse("image", "LcImage", props)
  if (typeof source !== "string" || !source.trim())
    throw new TypeError("LcImage needs a logical asset name in its source prop")
  if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(source))
    throw new TypeError(
      `LcImage needs a logical asset name. To render ${source}, use <img> with width and height`,
    )

  const resolve = hostOf(host).image
  if (!resolve)
    throw new TypeError(
      `LcImage needs a Host.image resolver for ${source}. Supply it with connectHost or the host prop`,
    )
  const asset = resolve(source)
  if (!asset) throw new TypeError(`LcImage can't find ${source} through Host.image`)
  if (typeof asset.src !== "string" || !asset.src.trim())
    throw new TypeError(`LcImage needs a URL from Host.image for ${source}`)

  const imageWidth = width ?? asset.width
  const imageHeight = height ?? asset.height
  if (!sized(imageWidth) || !sized(imageHeight))
    throw new TypeError(
      `LcImage needs a positive integer width and height for ${source}. Supply them through Host.image or the props`,
    )

  return (
    <img
      {...attributes({ class: variant === "outline" ? "lc-image--outline" : undefined }, rest, {
        src: asset.src,
        alt,
        width: imageWidth,
        height: imageHeight,
      })}
    />
  )
}
