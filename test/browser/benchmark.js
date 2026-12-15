// Playwright supplies the tests actually collected, including generated cases and phone replays.
// The independent list keeps a deleted test or trace from silently shrinking the benchmark.
import { readFileSync, writeFileSync } from "node:fs"
import { relative } from "node:path"

export function auditRegistration(required, projects, rows) {
  const problems = []
  const pending = new Set()
  for (const project of projects) {
    for (const tag of project === "htmx" ? required.htmx : required.kit) {
      const key = `${project} ${tag}`
      if (pending.has(key)) problems.push(`Duplicate entry: ${key}`)
      pending.add(key)
    }
  }
  const seen = new Set()
  for (const { project, tag } of rows) {
    const key = `${project} ${tag}`
    if (seen.has(key)) problems.push(`Repeated test: ${key}`)
    else if (!pending.delete(key)) problems.push(`Unexpected test: ${key}`)
    seen.add(key)
  }
  for (const key of pending) problems.push(`Missing test: ${key}`)
  return problems
}

export function audit(required, projects, rows) {
  const problems = auditRegistration(required, projects, rows)
  for (const row of rows) {
    if (row.expected !== "passed" || row.results.length !== 1 || row.results[0] !== "passed")
      problems.push(
        `${row.project} ${row.tag}: expected ${row.expected}, got ${row.results.join(", ") || "no result"}`,
      )
  }
  return problems
}

export default class Benchmark {
  printsToStdio() {
    return true
  }

  onBegin(_config, suite) {
    this.suite = suite
  }

  onError(error) {
    if (process.env.LCUI_BENCHMARK_LIST === "1") console.error(error.stack ?? error.message)
  }

  onEnd() {
    // Playwright can finish loading with errors before collecting any tests.
    if (!this.suite) return
    try {
      const problems = this.report()
      for (const problem of problems) console.error(problem)
      if (problems.length) return { status: "failed" }
    } catch (error) {
      console.error(`Could not check the interaction benchmark: ${error.message}`)
      return { status: "failed" }
    }
  }

  report() {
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
    if (process.env.LCUI_BENCHMARK_LIST === "1") {
      const problems = auditRegistration(required, projects, rows)
      console.log(
        `Interaction benchmark preflight: ${rows.length} checks collected, ${problems.length} problems.`,
      )
      return problems
    }

    const problems = audit(required, projects, rows)
    const path = "test/dummy/tmp/interaction-benchmark.json"
    writeFileSync(path, JSON.stringify({ projects, problems, rows }, null, 2))
    console.log(
      `Interaction benchmark: ${rows.length} checks, ${problems.length} problems. ${path}`,
    )
    return problems
  }
}
