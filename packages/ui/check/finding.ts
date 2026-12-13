// ViewCheck's findings and rules, in Ruby's format: the same keys and messages, so an allow: list reads alike.

/** The kit's rules: what each finding says is wrong (the README's "The rules"). */
export const KIT_RULES = {
  kit_class: "1. Helper first: a hand-written kit class",
  look_class: "2. Options give the look, class: places it",
  unpublished: "3. Only published names",
  private_variable: "3. --_lc-* is private",
  hand_wired: "4. The kit wires its own behaviour",
  restyle: "5. Restyle through variables",
  restated_token: "5. A variable the kit already sets to that value is not restated",
  wrapped_data: "2. data: places the outer element; input_attributes: reaches the control",
  hidden_class: "6. Hide with the hidden attribute",
  own_viewport: "7. Read the phone breakpoint and reduced motion from the kit's viewport helper",
  rebuilt: "7. Use the kit's behaviour (a warning)",
  morph_without_id:
    "11. A row that animates through a morph has an id, so the morph can tell which row was added or removed",
} as const

/** The general web rules, from WCAG, the HTML spec and Vercel's Web Interface Guidelines. */
export const WEB_RULES = {
  img_alt: "An image without alt",
  img_size: "An image without dimensions",
  lazy_priority: "loading=lazy with fetchpriority=high",
  unlabelled: "A form control without a label",
  placeholder_label: "A placeholder as the only label",
  input_type: "An input without type",
  autocomplete: "A personal field without autocomplete",
  unnamed_icon: "An icon-only button or link without a name",
  viewport_zoom: "A viewport that stops zooming",
  paste_blocked: "Paste blocked",
  tabindex: "tabindex above 0",
  transition_all: "transition: all",
  unload: "An unload listener",
  no_store: "Cache-Control: no-store on a page",
} as const

export const RULES = { ...KIT_RULES, ...WEB_RULES }
export type Rule = keyof typeof RULES
export const RULE_NAMES = Object.keys(RULES) as Rule[]
const WARNINGS: readonly string[] = ["rebuilt"]

export interface Finding {
  path: string
  /** The line, or null for a finding about the allow list. */
  line: number | null
  rule: Rule | "stale_allow"
  message: string
  /** What triggered it (the class, attribute or name), for allow's "path:rule:token". */
  token: string | undefined
  /** A warning (rule 7) is reported and never fails. */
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
