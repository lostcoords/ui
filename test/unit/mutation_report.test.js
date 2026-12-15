import assert from "node:assert/strict"
import { constants } from "node:buffer"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"
import { strykerPlugins } from "../mutation/report.js"

test("large command output cannot prevent writing a scoreable and replayable mutation report", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "lcui-mutation-"))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const fileName = join(directory, "report.json")
  const Reporter = strykerPlugins[0].injectableClass
  const reporter = new Reporter({ jsonReporter: { fileName } })

  const source = 'const label = "東京"\n'
  const location = { start: { line: 1, column: 15 }, end: { line: 1, column: 19 } }
  const statusReason = "x".repeat(1024 * 1024)
  const oversizedCount = Math.ceil(constants.MAX_STRING_LENGTH / statusReason.length) + 1
  const killed = {
    id: "0",
    mutatorName: "StringLiteral",
    status: "Killed",
    replacement: '""',
    location,
  }
  const survivor = { ...killed, id: "1", status: "Survived" }
  const mutants = [survivor, ...Array(oversizedCount).fill({ ...killed, statusReason })]

  reporter.onMutationTestReportReady({ files: { "fixture.ts": { source, mutants } } })

  const saved = JSON.parse(readFileSync(fileName, "utf8")).files["fixture.ts"]
  assert.equal(saved.source, source)
  assert.equal(saved.mutants.length, mutants.length)
  assert.deepEqual(saved.mutants[0], survivor)
  assert.deepEqual(saved.mutants[1], killed)
})
