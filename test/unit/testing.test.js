import assert from "node:assert/strict"
import { test } from "node:test"
import * as testing from "../../lib/lostcoords/ui/test/testing.mjs"

test("@lostcoords/ui/testing exports the budgets, layout check and waits", () => {
  for (const name of ["assertPage", "assertPageWork", "assertWork", "assertStableLayout", "traceWork", "waitForFrames", "started", "settled", "PAGE_BUDGET"])
    assert.ok(name in testing, name)
})

test("started imports the entry in the page, and settled waits on the root it is given", async () => {
  const calls = []
  const page = {
    evaluate: async (run, argument) => calls.push(["evaluate", argument]),
    waitForFunction: async (run, argument) => calls.push(["waitForFunction", argument]),
  }
  await testing.started(page)
  await testing.started(page, { entry: "/assets/app.js" })
  await testing.settled(page, "#panel")
  assert.deepEqual(calls, [["evaluate", "lostcoords/ui"], ["evaluate", "/assets/app.js"], ["waitForFunction", "#panel"]])
})

test("assertPage refuses a browser that isn't Chromium", async () => {
  const page = { context: () => ({ browser: () => ({ browserType: () => ({ name: () => "webkit" }) }) }) }
  await assert.rejects(testing.assertPage(page), /Chromium/)
})
