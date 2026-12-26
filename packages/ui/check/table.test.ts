// spec/view_check.yml, the one table of findings, run on the TypeScript host: each row's bad fixtures give the
// finding and its good one doesn't (test/view_check_table_test.rb runs the same rows through ViewCheck).
import { afterAll, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { FINDINGS } from "./generated/findings.ts"
import { checkMotion } from "./motion.ts"
import { checkBuiltStylesheet } from "./stylesheet.ts"
import { checkViews, type Rule } from "./view_check.ts"

const HOST = "typescript"
interface Row {
  id: string
  check: string
  hosts: string[]
  severity: string | Record<string, string>
  fixtures: Record<string, { path?: string; bad: string | string[]; good: string }>
}
const table = Bun.YAML.parse(
  readFileSync(join(import.meta.dir, "../../../spec/view_check.yml"), "utf8"),
) as {
  findings: Row[]
  valid_views: Record<typeof HOST, Record<string, string>>
}

const roots: string[] = []
afterAll(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

function app(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), "lc-table-"))
  roots.push(root)
  for (const [path, source] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), source)
  }
  return root
}

/** The ids the check reports for a fixture, and whether each of that id warns. */
function found(row: Row, source: string): { id: string; warning: boolean }[] {
  const fixture = row.fixtures[HOST] as NonNullable<Row["fixtures"][string]>
  if (row.check === "motion")
    return checkMotion(source).map((each) => ({ id: each.kind, warning: false }))
  if (row.check === "stylesheet")
    return checkBuiltStylesheet(source).map((each) => ({ id: each.kind, warning: false }))
  const root = app({ [fixture.path as string]: source })
  return checkViews({ root, rules: [row.id as Rule] })
    .filter((each) => each.rule === row.id)
    .map((each) => ({ id: each.rule, warning: each.warning }))
}

describe("spec/view_check.yml", () => {
  test("app layout, local components and styles on public roots pass without warnings", () => {
    expect(checkViews({ root: app(table.valid_views[HOST]) })).toEqual([])
  })

  test("the generated findings are the table's rows for this host", () => {
    expect(FINDINGS.map((each) => each.id).sort()).toEqual(
      table.findings
        .filter((row) => row.hosts.includes(HOST))
        .map((row) => row.id)
        .sort(),
    )
  })

  for (const row of table.findings.filter((each) => each.hosts.includes(HOST))) {
    test(`${row.id}: its bad fixtures give it and its good one doesn't`, () => {
      const fixture = row.fixtures[HOST] as NonNullable<Row["fixtures"][string]>
      const severity =
        typeof row.severity === "string" ? row.severity : (row.severity[HOST] as string)
      for (const bad of [fixture.bad].flat()) {
        const reported = found(row, bad)
        expect(reported.map((each) => each.id)).toContain(row.id)
        for (const each of reported)
          expect(each.warning).toBe(severity === "warning" && row.check === "views")
      }
      expect(found(row, fixture.good).map((each) => each.id)).not.toContain(row.id)
    })
  }
})
