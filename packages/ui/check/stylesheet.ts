// A stylesheet: each rule's resolved selectors and declarations, nesting followed (ViewCheck's Stylesheet).
import { normalize, readBuilt } from "./built.ts"
import { type Finding, finding as make } from "./finding.ts"
import { contract, namesPart, themeTokens } from "./kit.ts"
import { isKitLayer } from "./motion.ts"

interface Rule {
  selectors: string[]
  declarations: [property: string, value: string, line: number][]
  line: number
}

/** Top-level pieces of a selector, split at commas, or at combinators with by: "combinator". */
export function splitSelector(text: string, by: "comma" | "combinator" = "comma"): string[] {
  const parts = [""]
  let depth = 0
  for (const char of text) {
    if ("([".includes(char)) depth += 1
    if (")]".includes(char)) depth -= 1
    if (depth === 0 && (by === "comma" ? char === "," : " >+~".includes(char))) parts.push("")
    else parts[parts.length - 1] += char
  }
  return parts.map((part) => part.trim()).filter(Boolean)
}

/** The text with each :name(...) removed, nested parentheses included. */
function withoutPseudos(text: string, names: readonly string[]): string {
  let out = ""
  for (let index = 0; index < text.length; ) {
    const name = names.find((candidate) => text.startsWith(`:${candidate}(`, index))
    if (!name) {
      out += text[index++]
      continue
    }
    let depth = 0
    index += name.length + 1
    do {
      if (text[index] === "(") depth += 1
      if (text[index] === ")") depth -= 1
      index += 1
    } while (depth > 0 && index < text.length)
  }
  return out
}

const SKIPPED =
  /^@(?:keyframes|-webkit-keyframes|font-face|property|utility|custom-variant|variant|counter-style|page)\b/

interface Frame {
  selectors: string[] | undefined
  skip: boolean
  declarations: Rule["declarations"]
  line: number
}

const resolve = (prelude: string, parents: string[] | undefined) =>
  splitSelector(prelude).flatMap((selector) =>
    parents
      ? parents.map((parent) =>
          selector.includes("&") ? selector.replaceAll("&", parent) : `${parent} ${selector}`,
        )
      : [selector],
  )

function parse(source: string): Rule[] {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "))
  const lineAt = (offset: number) => text.slice(0, offset).split("\n").length
  const rules: Rule[] = []
  const stack: Frame[] = []
  let buffer = ""
  let start: number | undefined
  let quote: string | undefined
  const addDeclaration = (frame: Frame | undefined) => {
    const body = buffer.trim()
    if (!body || !frame) return
    const colon = body.indexOf(":")
    const [property, value] = body.startsWith("@")
      ? [body.split(/\s+/)[0] as string, body]
      : [body.slice(0, colon), colon < 0 ? "" : body.slice(colon + 1)]
    frame.declarations.push([property.trim(), value.trim(), lineAt(start ?? 0)])
  }
  for (let index = 0; index < text.length; index++) {
    const char = text[index] as string
    if (quote) {
      if (char === quote) quote = undefined
      buffer += char
    } else if (char === '"' || char === "'") {
      quote = char
      start ??= index
      buffer += char
    } else if (char === "{") {
      const prelude = buffer.trim()
      const parent = stack.at(-1)
      const theme = /^@theme\b/.test(prelude) && !parent
      stack.push({
        selectors: theme
          ? [":root"]
          : prelude.startsWith("@")
            ? parent?.selectors
            : resolve(prelude, parent?.selectors),
        skip: SKIPPED.test(prelude) || !!parent?.skip,
        declarations: [],
        line: lineAt(start ?? index),
      })
      buffer = ""
      start = undefined
    } else if (char === ";" || char === "}") {
      addDeclaration(stack.at(-1))
      buffer = ""
      start = undefined
      const frame = char === "}" ? stack.pop() : undefined
      if (frame?.selectors && !frame.skip && frame.declarations.length)
        rules.push({
          selectors: frame.selectors,
          declarations: frame.declarations,
          line: frame.line,
        })
    } else {
      if (start === undefined && !/\s/.test(char)) start = index
      buffer += char
    }
  }
  return rules
}

/** The findings in a stylesheet: transition: all, a variable the kit sets already, and a kit component restyled by property. */
export function checkStylesheet(path: string, source: string, own: readonly string[]): Finding[] {
  const found: Finding[] = []
  // A selector whose subject is a kit class or slot, or an attribute or pseudo-class alone ([aria-current="page"]) under
  // one: `.lc-nav-list [aria-current="page"]` styles the part the kit renders there.
  const subject = (selector: string) => {
    const compounds = splitSelector(selector, "combinator").map((compound) =>
      withoutPseudos(compound, ["has", "not"]),
    )
    const last = compounds.pop() ?? ""
    const kit = (text: string) =>
      namesPart(
        text.replace(/\.(lc-[\w-]+)/g, (whole, name: string) => (own.includes(name) ? "" : whole)),
      )
    return (
      kit(last) || (/^(?:\[[^\]]*\]|::?[\w-]+(?:\([^)]*\))?)+$/.test(last) && compounds.some(kit))
    )
  }
  for (const rule of parse(source)) {
    const room = rule.declarations.some(
      ([key, value]) =>
        (key.startsWith("padding") && value.includes("--lc-focus-clearance")) ||
        (key === "@apply" && /\blc-(?:scroll-(?:x|y|room)|focus-ring-inset)\b/.test(value)),
    )
    const group = rule.selectors.some((selector) =>
      /\b(?:form|fieldset|dialog|nav)\b|\[role=["']?(?:toolbar|menu|tablist|dialog)\b/.test(
        selector,
      ),
    )
    const clip = rule.declarations.find(([key, value]) => {
      if (key === "@apply")
        return (
          /\boverflow(?:-[xy])?-(?:auto|scroll)\b/.test(value) ||
          (group && /\boverflow(?:-[xy])?-(?:hidden|clip)\b/.test(value))
        )
      return (
        /^overflow(?:-[xy]|-block|-inline)?$/.test(key) &&
        (/\b(?:auto|scroll)\b/.test(value) || (group && /\b(?:clip|hidden)\b/.test(value)))
      )
    })
    if (clip && !room)
      found.push(
        make(
          path,
          clip[2],
          "focus_clearance",
          `A clipping container can cut off keyboard focus in \`${rule.selectors[0]}\`. Use lc-scroll-x or lc-scroll-y, reserve --lc-focus-clearance, or check inset rings`,
          rule.selectors[0],
        ),
      )
    for (const [property, value, line] of rule.declarations)
      if (/^transition(?:-property)?$/.test(property) && /(?:^|,)\s*all\b/.test(value))
        found.push(
          make(
            path,
            line,
            "transition_all",
            "transition: all animates every property, layout ones too; name the properties",
          ),
        )
    // A custom property on :root, <html> or in an @theme block that the kit's theme sets to that one value already.
    if (rule.selectors.every((selector) => /^(?::root|html)$/.test(selector)))
      for (const [property, value, line] of rule.declarations) {
        const kit = themeTokens.get(property)
        const flat = value.replace(/\s+/g, " ")
        if (property.startsWith("--") && kit?.size === 1 && kit.has(flat))
          found.push(
            make(
              path,
              line,
              "restated_token",
              `\`${property}\` is set to ${flat}, which is the kit's own value; delete it, and set the variable only where it differs`,
              property,
            ),
          )
      }
    for (const name of new Set(
      rule.selectors.flatMap((selector) =>
        [...selector.matchAll(/\.(open|active|is-[\w-]+)(?![\w-])/g)].map(
          (match) => match[1] as string,
        ),
      ),
    ))
      found.push(
        make(
          path,
          rule.line,
          "state_class",
          `\`.${name}\` is a state class the app writes; state is an attribute (aria-expanded, data-open) and the rule is a variant or \`[attribute]\` selector on it`,
          name,
        ),
      )
    // Setting a --lc-* variable is how to restyle; --_lc-* is rule 3's, and another custom property changes nothing.
    const restyled = rule.declarations.filter(([property]) => !property.startsWith("--"))
    const target = rule.selectors.find(subject)
    if (target && restyled.length)
      found.push(
        make(
          path,
          rule.line,
          "restyle",
          `\`${target}\` sets ${[...new Set(restyled.map(([property]) => property))].join(", ")} on a kit component or its parts; set its --lc-* variables (the contract lists them), pass an option, or ask the kit for a variable`,
        ),
      )
  }
  return found
}

/** Whether a --lc-* name is one the contract lists, by itself or in a family. */
export const isVariable = (name: string) =>
  [...contract.variables].some((known) =>
    known.endsWith("-*") ? name.startsWith(known.slice(0, -1)) : known === name,
  )

// The rules that make Chromium restyle far more than they style, in a built stylesheet (Lostcoords::Ui::StylesheetCheck).

export type BuiltKind =
  | "unkeyed"
  | "root_has"
  | "universal_has"
  | "has_target"
  | "busy_ancestor"
  | "stale_allow"

const COSTS: Record<BuiltKind, string> = {
  unkeyed:
    "names no class, id, attribute or element in the part it styles, so Chromium tries it on every element in every restyle",
  root_has:
    "is a :has() on the root, checked again across the page whenever what it names changes anywhere",
  universal_has:
    "styles every element under or beside a :has() (Tailwind's group-has-* or peer-has-*), so Chromium restyles the whole page after any change to the DOM",
  has_target:
    "styles a bare element or attribute after a :has() on another element, so Chromium restyles everything under that element's ancestors whenever anything in them changes",
  busy_ancestor:
    "styles every element inside an element with aria-busy (Tailwind's group-aria-busy-*), and the host marks <html> busy on a visit, so every visit restyles the whole page",
  stale_allow: "is allowed, but no rule in the stylesheet needs it any more",
}

export interface BuiltFinding {
  kind: BuiltKind
  selector: string
  atRules: string[]
  /** What accepts it in the allow list: "stylesheet:selector". */
  key: string
  message: string
}

function fixFor(kind: BuiltKind, selector: string): string {
  if (kind === "root_has")
    return "set an attribute on <html> from the script that changes the state, or keep the argument to a fixed depth (> body > …)"
  if (kind === "universal_has")
    return "name the state as a variant of the element it styles: @custom-variant name (.ancestor:has(state) &)"
  if (kind === "has_target")
    return "set the :has() element's own variables and read them where the element is styled, or key the target by a class a helper renders"
  if (kind === "busy_ancestor") return "use in-aria-busy:, which styles the element itself"
  if (kind === "stale_allow") return "delete it from the allowlist"
  if (selector.includes(">:not(:last-child)"))
    return "use gap, or a border on each item, instead of space-* and divide-*"
  if (selector.startsWith("::view-transition")) return `write :root${selector}`
  if (/:(?:is|where)\(/.test(selector))
    return "write a plain selector list, or one :where() per element, instead of :is() or :where() with several arguments"
  return "put a class or attribute on the element it styles"
}

const BUCKETED_PSEUDOS = [
  ":root",
  ":host",
  ":focus",
  ":focus-visible",
  ":link",
  ":visited",
  ":any-link",
  "::placeholder",
  "::file-selector-button",
  "::slotted",
  "::part",
  "::cue",
]
/** Chromium never collects a rule inside these unless the visitor asks for the mode. */
const NEVER_COLLECTED = [
  /forced-colors:\s*active/,
  /prefers-reduced-motion:\s*reduce/,
  /^@layer properties$/,
]

/** The text of each balanced (...) after a match of prefix, without the parentheses. */
function argumentsAfter(text: string, prefix: RegExp): string[] {
  const found: string[] = []
  for (const match of text.matchAll(new RegExp(prefix.source, "g"))) {
    let index = match.index + match[0].length
    if (text[index] !== "(") continue
    let depth = 0
    const start = index
    do {
      if (text[index] === "(") depth += 1
      if (text[index] === ")") depth -= 1
      index += 1
    } while (depth > 0 && index < text.length)
    found.push(text.slice(start + 1, index - 1))
  }
  return found
}

/** The text with each balanced (...) shortened to (). */
function withoutArguments(text: string): string {
  let out = ""
  let depth = 0
  for (const char of text) {
    if (char === "(") {
      if (depth === 0) out += "()"
      depth += 1
    } else if (char === ")") depth -= 1
    else if (depth === 0) out += char
  }
  return out
}

function keyed(selector: string): boolean {
  const compound = splitSelector(selector, "combinator").at(-1) ?? ""
  const top = withoutArguments(compound)
  if (/(?:^|[^:\w-])[.#[]|^[a-z]/i.test(top) && !top.startsWith("*")) return true
  if (
    BUCKETED_PSEUDOS.some((pseudo) =>
      new RegExp(`${pseudo.replaceAll(":", "\\:")}(?![\\w-])`).test(top),
    )
  )
    return true
  // A one-argument :is() or :where() is filed under its argument's key.
  return argumentsAfter(compound, /:(?:is|where)/).some(
    (argument) => splitSelector(argument).length === 1 && keyed(argument),
  )
}

function wideRootHas(selector: string): boolean {
  return argumentsAfter(selector, /(?:^|[\s>+~])(?::root|html|body)[^\s>+~]*?:has/)
    .flatMap((argument) => splitSelector(argument))
    .some((argument) => !argument.startsWith(">") || /[^>+~(,]\s[^>+~)]/.test(argument))
}

/** A selector's compounds at the top level, each with the combinator before it. */
function compounds(text: string): [string | undefined, string][] {
  const parts: [string | undefined, string][] = [[undefined, ""]]
  let combinator: string | undefined
  let depth = 0
  for (const char of text) {
    if ("([".includes(char)) depth += 1
    if (")]".includes(char)) depth -= 1
    if (depth === 0 && " >+~".includes(char)) {
      if (!(char === " " && combinator)) combinator = char
    } else {
      if (combinator) {
        if ((parts.at(-1) as [string | undefined, string])[1] !== "") parts.push([combinator, ""])
        combinator = undefined
      }
      ;(parts.at(-1) as [string | undefined, string])[1] += char
    }
  }
  return parts
}

/** universal_has for `:has(…) *` or `:has(…) ~ *`, has_target for `:has(…) a` or `:has(…) > [data-slot]`, busy_ancestor for `[aria-busy] *`, in the selector or in an :is() or :where() inside it. */
function universalAncestor(selector: string): BuiltKind | undefined {
  const texts = [
    selector,
    ...argumentsAfter(selector, /:(?:is|where)/).flatMap((argument) => splitSelector(argument)),
  ]
  for (const text of texts) {
    const parts = compounds(text)
    for (let index = 1; index < parts.length; index++) {
      const [, ancestor] = parts[index - 1] as [string | undefined, string]
      const [combinator, compound] = parts[index] as [string | undefined, string]
      if (compound === "*") {
        if (ancestor.includes(":has(") && combinator !== ">") return "universal_has"
        if (ancestor.includes("[aria-busy") && combinator === " ") return "busy_ancestor"
      }
      if (
        ancestor.includes(":has(") &&
        (combinator === " " || combinator === ">") &&
        !/\.[\w-]/.test(compound)
      )
        return "has_target"
    }
  }
  return undefined
}

function kindOf(selector: string): BuiltKind | undefined {
  if (wideRootHas(selector)) return "root_has"
  if (!keyed(selector)) return "unkeyed"
  return universalAncestor(selector)
}

/** The findings in a built stylesheet. skipKit leaves out the kit's own layers. */
export function checkBuiltStylesheet(
  css: string,
  { allow = {}, skipKit = false }: { allow?: Record<string, string>; skipKit?: boolean } = {},
): BuiltFinding[] {
  const unexplained = Object.entries(allow).filter(
    ([, reason]) => typeof reason !== "string" || !reason.trim(),
  )
  if (unexplained.length)
    throw new Error(
      `Give each allowed selector the reason it may stay: ${unexplained.map(([key]) => key).join(", ")}`,
    )
  const allowed = new Set(Object.keys(allow).map(normalize))
  const needed = new Set<string>()
  const seen = new Set<string>()
  const found: BuiltFinding[] = []
  const build = (kind: BuiltKind, selector: string, atRules: string[]): BuiltFinding => {
    const where = atRules
      .filter((rule) => !/^@layer (?:theme|base|components|utilities)$/.test(rule))
      .join(" ")
    return {
      kind,
      selector,
      atRules,
      key: `stylesheet:${selector}`,
      message:
        kind === "stale_allow"
          ? `\`${selector}\` ${COSTS[kind]}; ${fixFor(kind, selector)}`
          : `\`${selector}\`${where ? ` in ${where}` : ""} ${COSTS[kind]}; ${fixFor(kind, selector)} (allow: "stylesheet:${selector}")`,
    }
  }
  for (const rule of readBuilt(css).rules) {
    if (skipKit && isKitLayer(rule.atRules)) continue
    if (rule.atRules.some((at) => NEVER_COLLECTED.some((pattern) => pattern.test(at)))) continue
    for (const selector of rule.selectors) {
      const kind = kindOf(selector)
      if (!kind) continue
      if (allowed.has(selector)) {
        needed.add(selector)
        continue
      }
      const key = `${kind}|${selector}|${rule.atRules.join()}`
      if (!seen.has(key) && seen.add(key)) found.push(build(kind, selector, rule.atRules))
    }
  }
  return [
    ...found,
    ...[...allowed]
      .filter((selector) => !needed.has(selector))
      .map((selector) => build("stale_allow", selector, [])),
  ]
}
