#!/usr/bin/env bun
// bunx lc-check [root] [--include <glob>]... [--warnings=false]
// bunx lc-check --agents [path] [--check]   writes the kit's block into AGENTS.md (or fails with --check while it is stale)
// bunx lc-check --gallery [path.tsx]        creates an editable gallery for a development route
//
// Reads an app's .tsx, scripts and stylesheets for the kit's rules and the general web rules (checkViews), prints one
// line per finding (path:line: rule: message), and exits 1 on a failure or an empty scan. root defaults to the working directory. The
// app's allow, own, exclude and rules come from lc-check.config.ts (or .json) in root, which default-exports them:
//
//   export default { allow: { "views:app/views/x.tsx:kit_class": "why it may stay" }, own: ["lc-mine"], exclude: [], rules: [],
//     stylesheet: "public/assets/app.css" }   // the built stylesheet: its motion ("motion:kind:selector" keys) and the rules that restyle the page ("stylesheet:selector" keys)
import { constants, copyFileSync, existsSync, mkdirSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { keepAgents } from "./agents.ts"
import { allowKey } from "./finding.ts"
import {
  type CheckOptions,
  checkBuilt,
  failures,
  format,
  SOURCES,
  scanViews,
  warnings,
} from "./view_check.ts"

const args = process.argv.slice(2)
const include: string[] = []
const positional: string[] = []
for (let index = 0; index < args.length; index++) {
  const arg = args[index] as string
  if (arg === "--include" || arg.startsWith("--include=")) {
    const glob = arg === "--include" ? args[++index] : arg.slice("--include=".length)
    if (!glob || glob.startsWith("--")) {
      console.error("lc-check: give --include a path or glob, for example --include 'src/**/*.tsx'")
      process.exit(1)
    }
    include.push(glob)
  } else if (
    arg !== "--warnings=false" &&
    arg !== "--gallery" &&
    arg !== "--agents" &&
    arg !== "--check"
  )
    positional.push(arg)
}
if (args.includes("--help") || args.includes("-h")) {
  console.log(
    `Usage: lc-check [root] [--include <glob>]... [--warnings=false]
       lc-check --agents [path] [--check]
       lc-check --gallery [path.tsx]

Reads ${SOURCES.join(", ")} by default. Replace the default with one or more globs under root,
for example lc-check --include 'page.tsx' --include 'src/**/*.tsx'.`,
  )
  process.exit(0)
}
if (args.includes("--gallery")) {
  const path = resolve(positional[0] ?? "ui_gallery.tsx")
  if (existsSync(path)) console.log(`Keeping existing ${path}`)
  else {
    mkdirSync(dirname(path), { recursive: true })
    copyFileSync(
      new URL("./templates/gallery.tsx.template", import.meta.url),
      path,
      constants.COPYFILE_EXCL,
    )
    console.log(`Created ${path}. Mount UiGallery in development only.`)
  }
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

const globs = include.length ? include : (config.include ?? SOURCES)
const { findings: found, sourceCount } = scanViews({ ...config, root, include: globs })
if (!sourceCount)
  console.error(
    `lc-check: no source files matched ${JSON.stringify(globs)} under ${root} after exclusions. Check your globs or pass --include 'page.tsx' --include 'src/**/*.tsx'.`,
  )
const shown = args.includes("--warnings=false") ? failures(found) : found
for (const each of shown)
  console.log(
    `${each.warning ? "warning: " : ""}${format(each)}${each.rule === "stale_allow" ? "" : ` (allow: ${JSON.stringify(allowKey(each))})`}`,
  )
const built = config.stylesheet
  ? checkBuilt({
      root,
      stylesheet: config.stylesheet,
      allow: config.allow as Record<string, string>,
    })
  : []
for (const each of built)
  console.log(
    `${each.path}: ${each.message}${each.message.includes("(allow:") || each.message.includes("allowlist") ? "" : ` (allow: ${JSON.stringify(each.key)})`}`,
  )
const failed = failures(found)
const count = failed.length + built.length
if (count)
  console.log(
    `lc-check: ${count} ${count === 1 ? "finding" : "findings"}${warnings(found).length ? `, ${warnings(found).length} warnings` : ""}`,
  )
process.exit(count || !sourceCount ? 1 : 0)
