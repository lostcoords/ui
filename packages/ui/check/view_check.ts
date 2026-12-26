// ViewCheck for TSX: an app's views, scripts and stylesheets held to the kit's rules (the README's "The rules")
// and the general web rules, as Lostcoords::Ui::ViewCheck holds an app's ERB. The same rules, keys, messages and
// allow: format. A `.tsx` file is parsed (oxc, an ESTree with JSX), and each JSX element is read as the ERB helper
// call it is: <LcButton> is lc_button, whose options, element and classes the core's generated specs name, and an
// intrinsic element is a hand-written one.
//
//   const findings = checkViews({ root: ".", allow: { "views:app/views/x.tsx:kit_class": "why it may stay" } })
//   expect(failures(findings)).toEqual([])
//
// allow is the key form of the Rails checks' config.lostcoords_ui.allow, each key printed by the finding it accepts (lc-check
// prints it): "views:" and "path:rule", "path:rule:token" (the class, attribute or name that triggered the finding, which an
// edit above it doesn't move) or "path:line:rule" (path may be a glob) to the reason it may stay, or is a RegExp
// matched against the finding's text. An entry no finding needs any more is a finding itself (stale_allow), so an
// allowlist can only shrink. A warning is reported, never failed.
import { readFileSync } from "node:fs"
import { normalize } from "node:path/posix"
import { parseSync } from "oxc-parser"
import {
  type Finding,
  format,
  finding as make,
  type Report,
  RULE_NAMES,
  RULES,
  type Rule,
} from "./finding.ts"
import { REMOVED_RULES } from "./generated/findings.ts"
import { checkJsx } from "./jsx.ts"
import { checkMotion } from "./motion.ts"
import { checkBuiltStylesheet, checkStylesheet } from "./stylesheet.ts"
import {
  checkNames,
  checkNoStore,
  checkPageEvents,
  checkScript,
  checkStaleSelectors,
} from "./text.ts"

export { type Finding, format, KIT_RULES, RULES, type Rule, WEB_RULES } from "./finding.ts"

export interface CheckOptions {
  /** The app's directory. */
  root: string
  /** "views:path:rule", "views:path:rule:token" or "views:path:line:rule" (path may be a glob), or a RegExp, mapped to why it may stay (a warning too). */
  allow?: Record<string, string> | Map<string | RegExp, string>
  /** The rules to check, all by default. */
  rules?: readonly Rule[]
  /** The app's own names that start lc-. */
  own?: readonly string[]
  /** Globs of paths under root to leave unread. */
  exclude?: readonly string[]
  /** Globs under root to read: views and scripts (.tsx, .ts, .js, .mjs) and stylesheets (.css). */
  include?: readonly string[]
  /** The built stylesheet, or stylesheets, under root: held to the Motion guide and to the rules that keep the page from restyling whole (checkBuilt). */
  stylesheet?: string | readonly string[]
}

const SOURCE_GLOB = "**/*.{tsx,ts,js,mjs,css}"
export const SOURCES = [`app/${SOURCE_GLOB}`]
const SKIPPED = /\/(?:assets\/builds|node_modules|generated)\/|\.test\.[tj]sx?$|\.d\.ts$/

const fnmatch = (glob: string, path: string) => new Bun.Glob(normalize(glob)).match(path)
const ENTRY = /^(?<path>[^:]+):(?:(?<line>\d+):)?(?<rule>[a-z_]+)(?::(?<token>.+))?$/s

function checkRemovedRule(rule: string) {
  if (Object.hasOwn(REMOVED_RULES, rule))
    throw new Error(
      `${rule} was removed in ${REMOVED_RULES[rule]}. Apps own layout and styling. Please remove it from rules and allow.`,
    )
}

function entry(key: string | RegExp) {
  if (key instanceof RegExp) return undefined
  const match = (key.startsWith("views:") ? ENTRY.exec(key.slice("views:".length)) : null)
    ?.groups as { path: string; line?: string; rule: string; token?: string } | undefined
  if (match) checkRemovedRule(match.rule)
  if (!match || !(match.rule in RULES) || (match.line && match.token))
    throw new Error(
      `allow: ${JSON.stringify(key)} is not "views:path:rule", "views:path:rule:token" (the class or name in the finding, as \`quoted\` in its message), "views:path:line:rule" or a RegExp; the rules are ${RULE_NAMES.join(", ")}`,
    )
  return match
}

const allows = (key: string | RegExp, found: Finding) => {
  if (key instanceof RegExp) return key.test(format(found))
  const match = entry(key) as NonNullable<ReturnType<typeof entry>>
  return (
    match.rule === found.rule &&
    fnmatch(match.path, found.path) &&
    (!match.line || Number(match.line) === found.line) &&
    (!match.token || match.token === found.token)
  )
}

function readViews(path: string, source: string, own: readonly string[]): Finding[] {
  const found: Finding[] = []
  const report: Report = (line, rule, message, token) =>
    found.push(make(path, line, rule, message, token))
  if (path.endsWith(".css"))
    return [...checkStylesheet(path, source, own), ...checkNames(path, source, own)]
  if (path.endsWith(".tsx")) {
    const parsed = parseSync(path, source, { lang: "tsx" })
    if (parsed.errors.length) throw new Error(`${path}: ${parsed.errors[0]?.message}`)
    checkJsx(report, parsed.program, source)
  } else found.push(...checkScript(path, source))
  // An email's markup is written for mail clients, which ignore a stylesheet.
  const mailer = /mailer|email/.test(path)
  return [
    ...found.filter(
      (each) => !(mailer && each.rule === "hidden_class" && each.token === "display:none"),
    ),
    ...checkNames(path, source, own),
    ...checkNoStore(path, source),
    ...checkPageEvents(path, source),
  ]
}

/** Every finding, warnings included, in file order, then each stale allowlist entry. */
export function checkViews(options: CheckOptions): Finding[] {
  return scanViews(options).findings
}

/** The CLI also needs to tell an empty scan from a clean one. */
export function scanViews({
  root,
  allow = {},
  rules = RULE_NAMES,
  own = [],
  exclude = [],
  include = SOURCES,
}: CheckOptions) {
  // The motion and stylesheet checks of a built stylesheet read their own keys (checkBuilt).
  const allowed = (allow instanceof Map ? [...allow] : Object.entries(allow)).filter(
    ([key]) => !/^(?:motion|stylesheet):/.test(String(key)),
  )
  const unexplained = allowed
    .filter(([, reason]) => typeof reason !== "string" || !reason.trim())
    .map(([key]) => String(key))
  if (unexplained.length)
    throw new Error(`Give each allowed finding the reason it may stay: ${unexplained.join(", ")}`)
  for (const [key] of allowed) entry(key)
  const unknown = rules.filter((rule) => !(rule in RULES))
  for (const rule of unknown) checkRemovedRule(rule)
  if (unknown.length)
    throw new Error(`Unknown rules: ${unknown.join(", ")}; the rules are ${RULE_NAMES.join(", ")}`)

  const supported = new Bun.Glob(SOURCE_GLOB)
  // Bun preserves ./ in matches. Use one root-relative path for overlapping globs and allow keys.
  const matched = include.flatMap((glob) => [...new Bun.Glob(glob).scanSync({ cwd: root })])
  const paths = [...new Set(matched.map(normalize))]
    .filter(
      (path) =>
        supported.match(path) &&
        !SKIPPED.test(`/${path}`) &&
        !exclude.some((glob) => fnmatch(glob, path)),
    )
    .sort()
  const seen = new Set<string>()
  const sources = new Map(
    paths
      .map((path) => [path, readFileSync(`${root}/${path}`, "utf8")] as const)
      .filter(([, source]) => !/do not edit/i.test(source.slice(0, 300))),
  )
  const found = [
    ...[...sources].flatMap(([path, source]) => readViews(path, source, own)),
    ...checkStaleSelectors(sources),
  ]
    .filter((each) => (rules as readonly string[]).includes(each.rule))
    .filter((each) => !seen.has(format(each)) && seen.add(format(each)))
    .sort(
      (a, b) =>
        a.path.localeCompare(b.path) ||
        (a.line ?? 0) - (b.line ?? 0) ||
        a.rule.localeCompare(b.rule),
    )

  const used = new Set<string | RegExp>()
  const kept = found.filter((each) => {
    const key = allowed.find(([candidate]) => allows(candidate, each))?.[0]
    if (key !== undefined) used.add(key)
    return key === undefined
  })
  const stale = allowed
    .filter(([key]) => !used.has(key))
    .map(([key]) =>
      make(
        "allow",
        null,
        "stale_allow",
        `${key instanceof RegExp ? String(key) : JSON.stringify(key)} is allowed, but no finding needs it any more; delete it from the allowlist`,
      ),
    )
  return { findings: [...kept, ...stale], sourceCount: sources.size }
}

/** What checkBuilt reports: a motion or stylesheet finding, with the line it prints and its allow key. */
export interface BuiltReport {
  check: "motion" | "stylesheet"
  path: string
  message: string
  key: string
}

/**
 * The built stylesheets (paths under root) held to the Motion guide and to the rules that keep Chromium from restyling
 * the page: what assert_lc_motion and assert_lc_stylesheet hold in Rails. allow takes "motion:kind:selector" and
 * "stylesheet:selector" keys, each with the reason it may stay; keys of other checks are left alone.
 */
export function checkBuilt({
  root,
  stylesheet,
  allow = {},
}: {
  root: string
  stylesheet: string | readonly string[]
  allow?: Record<string, string>
}): BuiltReport[] {
  const take = (prefix: string) =>
    Object.fromEntries(
      Object.entries(allow)
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, reason]) => [key.slice(prefix.length), reason]),
    )
  return [stylesheet].flat().flatMap((path) => {
    const css = readFileSync(`${root}/${path}`, "utf8")
    return [
      ...checkMotion(css, { allow: take("motion:"), skipKit: true }).map((each) => ({
        check: "motion" as const,
        path,
        message: `${each.kind}: ${each.message}`,
        key: `motion:${each.key}`,
      })),
      ...checkBuiltStylesheet(css, { allow: take("stylesheet:"), skipKit: true }).map((each) => ({
        check: "stylesheet" as const,
        path,
        message: `${each.kind}: ${each.message}`,
        key: each.key,
      })),
    ]
  })
}

/** The findings that fail a check: all but a warning. */
export const failures = (findings: readonly Finding[]) => findings.filter((each) => !each.warning)
export const warnings = (findings: readonly Finding[]) => findings.filter((each) => each.warning)
