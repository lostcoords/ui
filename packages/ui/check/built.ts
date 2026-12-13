// A built stylesheet, minified or not, after Lightning CSS has flattened the nesting: each rule's selectors,
// declarations and the at-rules around it, and each @keyframes. MotionCheck and StylesheetCheck read it
// (lib/lostcoords/ui/motion_check.rb and stylesheet_check.rb are their Ruby twins).

export type Declaration = readonly [name: string, value: string, important: boolean]
export interface BuiltRule {
  selectors: string[]
  declarations: Declaration[]
  atRules: string[]
}
export interface Built {
  rules: BuiltRule[]
  keyframes: Map<string, [selector: string, declarations: Declaration[]][]>
}

/** Splits at the top level of parentheses and quotes. */
export function splitTop(text: string, on: string): string[] {
  const parts = [""]
  let depth = 0
  let quote: string | undefined
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = undefined
    } else if (char === '"' || char === "'") quote = char
    else if (char === "(") depth += 1
    else if (char === ")") depth -= 1
    if (depth === 0 && !quote && on.includes(char)) parts.push("")
    else parts[parts.length - 1] += char
  }
  return parts.map((part) => part.trim()).filter(Boolean)
}

/** A selector as the built stylesheet writes it: no space around combinators, one space between compounds. */
export const normalize = (text: string) =>
  text
    .trim()
    .replace(
      /("[^"]*"|'[^']*')|\s*([>+~])(?!=)\s*|\s+/g,
      (_, quoted?: string, combinator?: string) => quoted ?? combinator ?? " ",
    )

function blockEnd(css: string, open: number): number {
  let depth = 0
  let quote: string | undefined
  for (let index = open; index < css.length; index++) {
    const char = css[index] as string
    if (quote) {
      if (char === quote) quote = undefined
    } else if (char === '"' || char === "'") quote = char
    else if (char === "{") depth += 1
    else if (char === "}") {
      depth -= 1
      if (depth === 0) return index
    }
  }
  return css.length
}

function declarationsOf(body: string): Declaration[] {
  return splitTop(body, ";").flatMap((text) => {
    const colon = text.indexOf(":")
    if (colon < 0 || colon === text.length - 1) return []
    const value = text.slice(colon + 1)
    const important = /!\s*important\s*$/.test(value)
    return [
      [
        text.slice(0, colon).trim().toLowerCase(),
        value.replace(/\s*!\s*important\s*$/, "").trim(),
        important,
      ] as const,
    ]
  })
}

function framesOf(body: string): [string, Declaration[]][] {
  const result: [string, Declaration[]][] = []
  let position = 0
  for (let open = body.indexOf("{", position); open >= 0; open = body.indexOf("{", position)) {
    const close = blockEnd(body, open)
    for (const selector of splitTop(body.slice(position, open), ","))
      result.push([selector.toLowerCase(), declarationsOf(body.slice(open + 1, close))])
    position = close + 1
  }
  return result
}

export function readBuilt(source: string): Built {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, "")
  const built: Built = { rules: [], keyframes: new Map() }
  const read = (text: string, atRules: string[]) => {
    let prelude = ""
    let quote: string | undefined
    let depth = 0
    for (let position = 0; position < text.length; position++) {
      const char = text[position] as string
      if (quote) {
        if (char === quote) quote = undefined
        prelude += char
      } else if (char === '"' || char === "'") {
        quote = char
        prelude += char
      } else if (char === "(") {
        depth += 1
        prelude += char
      } else if (char === ")") {
        depth -= 1
        prelude += char
      } else if (char === "{" && depth === 0) {
        const head = prelude.trim().replace(/\s+/g, " ")
        const end = blockEnd(text, position)
        const body = text.slice(position + 1, end)
        if (/^@(?:-webkit-)?keyframes\s/.test(head))
          built.keyframes.set(
            head.split(" ").slice(1).join(" ").replace(/["']/g, ""),
            framesOf(body),
          )
        else if (
          head.startsWith("@") &&
          !/^@(?:font-face|property|page|counter-style|font-feature-values|view-transition)/.test(
            head,
          )
        )
          read(body, [...atRules, head])
        else if (!head.startsWith("@"))
          built.rules.push({
            selectors: splitTop(head, ",").map(normalize),
            declarations: declarationsOf(body),
            atRules,
          })
        position = end
        prelude = ""
      } else if (char === ";" && depth === 0) prelude = ""
      else if (char === "}") return
      else prelude += char
    }
  }
  read(css, [])
  return built
}
