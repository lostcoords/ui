import { expect, test } from "bun:test"
import { connectHost, type Host, LcImage, normalize, resetHost } from "./index.ts"

const source = "logo.svg"
const props = { source, alt: "" }
const image = { src: "/assets/logo.svg", width: 120, height: 40 }

test("requires a resolver and lets a render override the connected host", () => {
  resetHost()
  try {
    expect(() => LcImage(props)).toThrow("Host.image resolver for logo.svg")

    connectHost(() => ({ image: () => image }))
    const host: Host = { image: () => ({ ...image, src: "/assets/alternate.svg" }) }
    expect(normalize(String(LcImage({ ...props, host })))).toBe(
      '<img alt="" height="40" src="/assets/alternate.svg" width="120">\n',
    )
  } finally {
    resetHost()
  }
})

test("requires alt text or an explicit empty string", () => {
  expect(() => LcImage({ source })).toThrow("needs the alt prop")
})

test("requires a logical asset name", () => {
  expect(() => LcImage({ ...props, source: "" })).toThrow("logical asset name")
})

test("explicit dimensions can fill missing metadata, but both final axes must be positive integers", () => {
  const host: Host = { image: () => ({ src: image.src, height: image.height }) }
  expect(() => LcImage({ ...props, host })).toThrow(
    "positive integer width and height for logo.svg",
  )
  expect(() => LcImage({ ...props, host, width: 0 })).toThrow("positive integer")
  expect(() => LcImage({ ...props, host, width: 120, height: 20.5 })).toThrow("positive integer")
  expect(normalize(String(LcImage({ ...props, host, width: 120 })))).toBe(
    '<img alt="" height="40" src="/assets/logo.svg" width="120">\n',
  )
})

test("refuses an image with no served URL", () => {
  const host: Host = { image: () => ({ ...image, src: "" }) }
  expect(() => LcImage({ ...props, host })).toThrow("a URL from Host.image for logo.svg")
})
