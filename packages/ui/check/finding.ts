// ViewCheck's findings and rules, in Ruby's format: the same keys and messages, so an allow: list reads alike.

import { FINDINGS } from "./generated/findings.ts"

type Row = (typeof FINDINGS)[number]
type ViewRow = Extract<Row, { check: "views" }>
const views = FINDINGS.filter((row): row is ViewRow => row.check === "views")

/** The kit's rules: what each finding says is wrong, with the number of its rule in the README (spec/view_check.yml). */
export const KIT_RULES = Object.fromEntries(
  views
    .filter((row) => row.rule !== "web_rules")
    .map((row) => [row.id, `${row.number}. ${row.message}`]),
) as Record<Exclude<ViewRow, { rule: "web_rules" }>["id"], string>

/** The general web rules, from WCAG, the HTML spec and Vercel's Web Interface Guidelines. */
export const WEB_RULES = Object.fromEntries(
  views.filter((row) => row.rule === "web_rules").map((row) => [row.id, row.message]),
) as Record<Extract<ViewRow, { rule: "web_rules" }>["id"], string>

export const RULES = { ...KIT_RULES, ...WEB_RULES }
export type Rule = keyof typeof RULES
export const RULE_NAMES = Object.keys(RULES) as Rule[]
const WARNINGS: readonly string[] = views
  .filter((row) => row.severity === "warning")
  .map((row) => row.id)

export interface Finding {
  path: string
  /** The line, or null for a finding about the allow list. */
  line: number | null
  rule: Rule | "stale_allow"
  message: string
  /** What triggered it (the class, attribute or name), for allow's "path:rule:token". */
  token: string | undefined
  /** A warning is reported and never fails. */
  warning: boolean
}

export function finding(
  path: string,
  line: number | null,
  rule: Finding["rule"],
  message: string,
  token?: string,
): Finding {
  return {
    path,
    line,
    rule,
    message,
    token: token ?? message.match(/`([^`]+)`/)?.[1],
    warning: WARNINGS.includes(rule),
  }
}

/** `path:line: rule: message`, as Ruby's Finding#to_s. */
export const format = (found: Finding) =>
  `${found.path}${found.line === null ? "" : `:${found.line}`}: ${found.rule}: ${found.message}`

/** The key that accepts a finding in `allow`: `views:path:rule`, with `:token` when it has one. */
export const allowKey = (found: Finding) =>
  `views:${found.path}:${found.rule}${found.token ? `:${found.token}` : ""}`

/** A finding made where a source knows its path: report(line, rule, message, token). */
export type Report = (line: number, rule: Rule, message: string, token?: string) => void
