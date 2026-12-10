// remaining() from helpers/cooldown.js: the seconds a waiting button shows, and when they change.
import assert from "node:assert/strict"
import { register } from "node:module"
import { test } from "node:test"

register("./kit_imports.mjs", import.meta.url)
const { clock, remaining } = await import("../../app/javascript/lostcoords/ui/helpers/cooldown.js")

test("a part of a second left counts as a whole one, until the moment itself", () => {
  assert.deepEqual(remaining(30_000, 0), { seconds: 30, change: 1000 })
  assert.deepEqual(remaining(30_000, 1), { seconds: 30, change: 999 })
  assert.deepEqual(remaining(30_000, 29_999), { seconds: 1, change: 1 })
  assert.deepEqual(remaining(30_000, 30_000), { seconds: 0, change: null })
  assert.deepEqual(remaining(30_000, 31_000), { seconds: 0, change: null })
})

test("a moment that is no number is no wait", () => {
  assert.deepEqual(remaining(Number.NaN, 0), { seconds: 0, change: null })
})

test("a clock reads m:ss, and h:mm:ss from an hour", () => {
  assert.equal(clock(5), "0:05")
  assert.equal(clock(45), "0:45")
  assert.equal(clock(90), "1:30")
  assert.equal(clock(600), "10:00")
  assert.equal(clock(3665), "1:01:05")
})
