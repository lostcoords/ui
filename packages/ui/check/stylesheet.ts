// A stylesheet: each rule's resolved selectors and declarations, nesting followed (ViewCheck's Stylesheet).
import { type Finding, finding as make } from "./finding.ts"
import { contract, namesPart, themeTokens } from "./kit.ts"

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
  const subject = (selector: string) => {
    const last = withoutPseudos(splitSelector(selector, "combinator").at(-1) ?? "", ["has", "not"])
    return namesPart(
      last.replace(/\.(lc-[\w-]+)/g, (whole, name: string) => (own.includes(name) ? "" : whole)),
    )
  }
  for (const rule of parse(source)) {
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
