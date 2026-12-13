#!/usr/bin/env bun
// bunx lc-check [root] [--include <glob>]... [--warnings=false]
// bunx lc-check --agents [path] [--check]   writes the kit's block into AGENTS.md (or fails with --check while it is stale)
//
// Reads an app's .tsx, scripts and stylesheets for the kit's rules and the general web rules (checkViews), prints one
// line per finding (path:line: rule: message), and exits 1 when any fails. root defaults to the working directory. The
// app's allow, own, exclude and rules come from lc-check.config.ts (or .json) in root, which default-exports them:
//
//   export default { allow: { "views:app/views/x.tsx:kit_class": "why it may stay" }, own: ["lc-mine"], exclude: [], rules: [] }
import { existsSync } from "node:fs"
import { resolve } from "node:path"
import { keepAgents } from "./agents.ts"
import { allowKey } from "./finding.ts"
import { type CheckOptions, checkViews, failures, format, SOURCES, warnings } from "./view_check.ts"

const args = process.argv.slice(2)
const include: string[] = []
const positional: string[] = []
for (let index = 0; index < args.length; index++) {
  const arg = args[index] as string
  if (arg === "--include") include.push(args[++index] as string)
  else if (arg.startsWith("--include=")) include.push(arg.slice("--include=".length))
  else if (arg !== "--warnings=false" && arg !== "--agents" && arg !== "--check")
    positional.push(arg)
}
if (args.includes("--help") || args.includes("-h")) {
  console.log(
    "Usage: lc-check [root] [--include <glob>]... [--warnings=false]\n       lc-check --agents [path] [--check]",
  )
  process.exit(0)
}
if (args.includes("--agents")) {
  const path = resolve(positional[0] ?? "AGENTS.md")
  const check = args.includes("--check")
  const current = keepAgents(path, check)
  if (!current)
    console.log(`${path} has no current lostcoords-ui block: run bunx lc-check --agents`)
  process.exit(current ? 0 : 1)
}

const root = resolve(positional[0] ?? ".")
let config: Partial<CheckOptions> = {}
for (const name of ["lc-check.config.ts", "lc-check.config.json"])
  if (existsSync(`${root}/${name}`))
    config = (
      await import(
        `${root}/${name}`,
        name.endsWith(".json") ? { with: { type: "json" } } : undefined
      )
    ).default

const found = checkViews({
  ...config,
  root,
  include: include.length ? include : (config.include ?? SOURCES),
})
const shown = args.includes("--warnings=false") ? failures(found) : found
for (const each of shown)
  console.log(
    `${each.warning ? "warning: " : ""}${format(each)}${each.rule === "stale_allow" ? "" : ` (allow: ${JSON.stringify(allowKey(each))})`}`,
  )
const failed = failures(found)
console.log(
  `lc-check: ${failed.length} ${failed.length === 1 ? "finding" : "findings"}${warnings(found).length ? `, ${warnings(found).length} warnings` : ""}`,
)
process.exit(failed.length ? 1 : 0)
