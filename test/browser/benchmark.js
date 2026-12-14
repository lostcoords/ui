// Playwright supplies the tests actually collected, including generated cases and phone replays.
// The independent list keeps a deleted test or trace from silently shrinking the benchmark.
import { readFileSync, writeFileSync } from "node:fs"
import { relative } from "node:path"

export function audit(required, projects, rows) {
  const problems = []
  const pending = new Set()
  for (const project of projects) {
    for (const tag of project === "htmx" ? required.htmx : required.kit) {
      const key = `${project} ${tag}`
      if (pending.has(key)) problems.push(`Duplicate entry: ${key}`)
      pending.add(key)
    }
  }
  for (const row of rows) {
    const key = `${row.project} ${row.tag}`
    if (!pending.delete(key)) problems.push(`Unexpected or repeated test: ${key}`)
    if (row.expected !== "passed" || row.results.length !== 1 || row.results[0] !== "passed")
      problems.push(
        `${key}: expected ${row.expected}, got ${row.results.join(", ") || "no result"}`,
      )
  }
  for (const key of pending) problems.push(`Missing test: ${key}`)
  return problems
}

export default class Benchmark {
  onBegin(_config, suite) {
    this.suite = suite
  }

  onEnd() {
    const required = JSON.parse(readFileSync("test/interaction_benchmark.json", "utf8"))
    const projects = process.env.LCUI_BENCHMARK.split(",")
    const rows = []
    for (const test of this.suite.allTests()) {
      const tags = test.tags.filter((tag) => tag.startsWith("@LCUI-"))
      if (!tags.length) continue
      rows.push({
        project: test.parent.project().name,
        tag: tags.join(" "),
        title: test.title,
        file: relative(process.cwd(), test.location.file),
        line: test.location.line,
        expected: test.expectedStatus,
        results: test.results.map((result) => result.status),
      })
    }
    const problems = audit(required, projects, rows)
    const path = "test/dummy/tmp/interaction-benchmark.json"
    writeFileSync(path, JSON.stringify({ projects, problems, rows }, null, 2))
    console.log(
      `Interaction benchmark: ${rows.length} checks, ${problems.length} problems. ${path}`,
    )
    if (problems.length) {
      for (const problem of problems) console.error(problem)
      return { status: "failed" }
    }
  }
}
