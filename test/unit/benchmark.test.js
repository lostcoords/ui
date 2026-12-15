import assert from "node:assert/strict"
import test from "node:test"
import { audit, auditRegistration } from "../browser/benchmark.js"

const tag = "@LCUI-138-save"
const required = { kit: [tag], htmx: [tag] }
const pass = { project: "chromium", tag, expected: "passed", results: ["passed"] }
const check = (...rows) => audit(required, ["chromium"], rows)

test("collection finds missing, repeated and unregistered checks before any results exist", () => {
  const row = { project: "chromium", tag }
  const register = { kit: [tag, "@LCUI-94-return"], htmx: [] }
  assert.deepEqual(auditRegistration(register, ["chromium"], [row, row, { ...row, tag: "@LCUI-94-drag" }]), [
    `Repeated test: chromium ${tag}`,
    "Unexpected test: chromium @LCUI-94-drag",
    "Missing test: chromium @LCUI-94-return",
  ])
  assert.deepEqual(auditRegistration(required, ["chromium"], [row]), [])
})

test("a check on one host or engine cannot cover a missing check on another", () => {
  const projects = ["chromium", "webkit", "htmx"]
  const rows = projects.map((project) => ({ ...pass, project }))
  assert.deepEqual(audit(required, projects, rows), [])
  assert.deepEqual(audit(required, projects, rows.slice(1)), [`Missing test: chromium ${tag}`])
})

test("two copies of one regression cannot substitute for a deleted scenario", () => {
  const issues = audit({ kit: [tag, "@LCUI-94-return"] }, ["chromium"], [pass, pass])
  assert.equal(issues.length, 2)
  assert.match(issues[0], /Repeated/)
  assert.match(issues[1], /Missing.*94-return/)
})

test("a benchmark must pass once on its own merits", () => {
  for (const change of [
    { expected: "skipped", results: ["skipped"] },
    { expected: "failed", results: ["failed"] },
    { results: [] },
    { results: ["timedOut"] },
    { results: ["failed", "passed"] },
    { results: ["skipped"] },
  ]) assert.equal(check({ ...pass, ...change }).length, 1)
})
