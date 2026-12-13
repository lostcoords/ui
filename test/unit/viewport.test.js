// atLeast(), isAtLeast() and PHONE_QUERY from helpers/viewport.js, run by node's own test runner:
// node --test test/unit/
//
// The stand-in page answers getComputedStyle with the --breakpoint-* tokens the stylesheet declares.
import assert from "node:assert/strict"
import { afterEach, beforeEach, describe, test } from "node:test"

let tokens
beforeEach(() => {
  tokens = {}
  globalThis.document = { documentElement: {} }
  globalThis.getComputedStyle = () => ({ getPropertyValue: (name) => tokens[name] ?? "" })
  globalThis.window = { matchMedia: (query) => ({ query, matches: query === "(width >= 80rem)" }) }
})
afterEach(() => {
  for (const name of ["document", "getComputedStyle", "window"]) delete globalThis[name]
})

const { atLeast, isAtLeast, PHONE_QUERY } = await import("../../packages/ui/js/helpers/viewport.js")

describe("the breakpoint queries", () => {
  test("atLeast names a query for every breakpoint, from Tailwind's widths before the stylesheet is there", () => {
    assert.equal(atLeast("sm"), "(width >= 40rem)")
    assert.equal(atLeast("md"), "(width >= 48rem)")
    assert.equal(atLeast("lg"), "(width >= 64rem)")
    assert.equal(atLeast("xl"), "(width >= 80rem)")
    assert.equal(atLeast("2xl"), "(width >= 96rem)")
    assert.equal(PHONE_QUERY, "(width < 40rem)")
  })

  test("a width is the --breakpoint-* token the page carries, so a host's own reaches the script", () => {
    tokens["--breakpoint-xl"] = " 90rem "
    assert.equal(atLeast("xl"), "(width >= 90rem)")
  })

  test("isAtLeast asks the viewport, and an unknown name raises with the ones there are", () => {
    assert.equal(isAtLeast("xl"), true)
    assert.equal(isAtLeast("lg"), false)
    assert.throws(() => atLeast("huge"), /Unknown breakpoint "huge"; use sm,md,lg,xl,2xl/)
  })
})
