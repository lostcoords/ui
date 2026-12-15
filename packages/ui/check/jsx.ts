// The JSX of a .tsx file, read as ViewCheck reads an ERB template's helper calls and markup: each element is
// a kit component (<LcButton> is lc_button) or a hand-written one, and its attributes are its options and HTML.
import type { Report } from "./finding.ts"
import {
  componentOf,
  helperForTag,
  isBareControl,
  optionNames,
  tagOf,
  takesLabel,
  wrappedData,
  wrapper,
} from "./kit.ts"
import {
  checkAction,
  checkClasses,
  checkController,
  checkField,
  checkInlineHiding,
  checkTabindex,
  checkViewport,
  checkWidget,
  htmlLang,
  lazyPriority,
  PASTE,
  sized,
  type Token,
  UNLOAD,
  unnamedIcon,
} from "./rules.ts"

// oxc's ESTree, as far as this reads it.
type Node = any

interface Attr {
  /** The attribute's value node, or null for a bare attribute (`hidden`). */
  value: Node | null
  line: number
}
interface Element {
  tag: string
  /** The kit helper a <LcButton> renders. */
  helper: string | undefined
  attrs: Map<string, Attr>
  /** Whether a {...spread} may pass more, which leaves what it could hold unjudged. */
  spread: boolean
  line: number
  children: Node[]
  ancestors: Element[]
}

const CLASS_FUNCTIONS = [
  "cn",
  "clsx",
  "classNames",
  "classnames",
  "cx",
  "tw",
  "lcTw",
  "twMerge",
  "tokenList",
  "classList",
]
const SPECIAL: Record<string, string> = { classname: "class", htmlfor: "for" }
const snake = (name: string) => name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
const NAMING = ["aria-label", "aria-labelledby", "title"]
const UNNAMED_INPUTS = ["hidden", "submit", "button", "reset", "image"]
const ICON = /^(?:Lc)?(?:\w*Icon)$|^svg$/

/** Checks the JSX of a parsed program: every element, in file order. */
export function checkJsx(report: Report, program: Node, source: string) {
  const starts = [0]
  for (let index = source.indexOf("\n"); index >= 0; index = source.indexOf("\n", index + 1))
    starts.push(index + 1)
  const lineAt = (offset: number) => {
    let low = 0
    let high = starts.length
    while (low < high) {
      const middle = (low + high) >> 1
      if ((starts[middle] as number) <= offset) low = middle + 1
      else high = middle
    }
    return low
  }
  const slice = (node: Node) => source.slice(node.start, node.end)

  // A class list kept in a variable or constant, assigned once in the file.
  const values = new Map<string, Node | null>()
  const elements: Element[] = []
  const byNode = new Map<Node, Element>()
  const visit = (node: Node, ancestors: Element[]) => {
    if (!node || typeof node !== "object") return
    if (Array.isArray(node)) return node.forEach((child) => visit(child, ancestors))
    if (node.type === "VariableDeclarator" && node.id?.type === "Identifier" && node.init)
      values.set(node.id.name, values.has(node.id.name) ? null : node.init)
    let inner = ancestors
    if (node.type === "JSXElement") {
      const element = elementOf(node, ancestors)
      elements.push(element)
      byNode.set(node, element)
      inner = [...ancestors, element]
    }
    for (const [key, child] of Object.entries(node))
      if (key !== "parent" && child && typeof child === "object") visit(child, inner)
  }

  const nameOf = (name: Node): string =>
    name.type === "JSXIdentifier"
      ? name.name
      : name.type === "JSXMemberExpression"
        ? `${nameOf(name.object)}.${nameOf(name.property)}`
        : `${name.namespace.name}:${name.name.name}`
  const elementOf = (node: Node, ancestors: Element[]): Element => {
    const opening = node.openingElement
    const tag = nameOf(opening.name)
    const helper = helperForTag(tag)
    const intrinsic = /^[a-z]/.test(tag)
    const attrs = new Map<string, Attr>()
    let spread = false
    for (const attribute of opening.attributes) {
      if (attribute.type === "JSXSpreadAttribute") {
        spread = true
        continue
      }
      const written = nameOf(attribute.name)
      const key =
        written.includes("-") || written.includes(":")
          ? written.toLowerCase()
          : (SPECIAL[written.toLowerCase()] ?? (intrinsic ? written.toLowerCase() : snake(written)))
      attrs.set(key, { value: attribute.value, line: lineAt(attribute.start) })
    }
    return {
      tag,
      helper,
      attrs,
      spread,
      line: lineAt(node.start),
      children: node.children,
      ancestors,
    }
  }
  visit(program, [])

  // What a value says, when it is written out: a string, a template's static text, a name assigned once.
  const text = (node: Node, depth = 0): string | undefined => {
    switch (node?.type) {
      case "Literal":
        return typeof node.value === "string" || typeof node.value === "number"
          ? String(node.value)
          : undefined
      case "JSXExpressionContainer":
        return text(node.expression, depth)
      case "TemplateLiteral":
        return node.quasis
          .map(
            (quasi: Node, index: number) =>
              quasi.value.cooked + (index < node.expressions.length ? "§" : ""),
          )
          .join("")
      case "Identifier":
        return depth < 3 && values.get(node.name)
          ? text(values.get(node.name), depth + 1)
          : undefined
      case "TSAsExpression":
      case "TSSatisfiesExpression":
      case "ParenthesizedExpression":
        return text(node.expression, depth)
      default:
        return undefined
    }
  }

  // [[token, line]] of the classes a value holds as written: strings, templates, arrays, cn(...) lists,
  // conditionals, and a variable assigned once in the file.
  const tokens = (node: Node, seen = new Set<string>()): Token[] => {
    const words = (string: string, at: number): Token[] => {
      const found: Token[] = []
      for (const match of string.matchAll(/[^\s]+/g))
        if (!match[0].includes("§")) found.push([match[0], lineAt(at + match.index)])
      return found
    }
    switch (node?.type) {
      case "Literal":
        return typeof node.value === "string" ? words(node.value, node.start + 1) : []
      case "JSXExpressionContainer":
      case "TSAsExpression":
      case "TSSatisfiesExpression":
      case "ParenthesizedExpression":
        return tokens(node.expression, seen)
      case "TemplateLiteral":
        return node.quasis.flatMap((quasi: Node) => words(quasi.value.cooked, quasi.start))
      case "ArrayExpression":
        return node.elements.flatMap((element: Node) => tokens(element, seen))
      case "ObjectExpression":
        return node.properties.flatMap((property: Node) =>
          property.type === "Property" ? tokens(property.key, seen) : [],
        )
      case "CallExpression": {
        if (node.callee.type === "Identifier" && CLASS_FUNCTIONS.includes(node.callee.name))
          return node.arguments.flatMap((argument: Node) => tokens(argument, seen))
        const method =
          node.callee.type === "MemberExpression" ? node.callee.property.name : undefined
        return method === "join" || method === "trim" ? tokens(node.callee.object, seen) : []
      }
      case "ConditionalExpression":
        return [...tokens(node.consequent, seen), ...tokens(node.alternate, seen)]
      case "LogicalExpression":
        return node.operator === "&&"
          ? tokens(node.right, seen)
          : [...tokens(node.left, seen), ...tokens(node.right, seen)]
      case "BinaryExpression":
        return node.operator === "+"
          ? [...tokens(node.left, seen), ...tokens(node.right, seen)]
          : []
      case "Identifier": {
        const value = values.get(node.name)
        return value && !seen.has(node.name) ? tokens(value, new Set(seen).add(node.name)) : []
      }
      default:
        return []
    }
  }

  const value = (element: Element, name: string) => {
    const attribute = element.attrs.get(name)
    return attribute?.value ? text(attribute.value) : attribute ? "" : undefined
  }
  const has = (element: Element, ...names: string[]) =>
    names.some((name) => element.attrs.has(name))
  const lineOf = (element: Element, name: string) => element.attrs.get(name)?.line ?? element.line
  const shown = (element: Element) =>
    element.helper ? `<${tagOf(element.helper)}>` : `<${element.tag}>`
  /** The pairs of a data={{ ... }} object, with the data-* attributes written out. */
  const dataKeys = (element: Element) => {
    const data = element.attrs.get("data")?.value?.expression
    const pairs = new Map<string, Node>()
    if (data?.type === "ObjectExpression")
      for (const property of data.properties)
        if (property.type === "Property")
          pairs.set(
            (property.key.name ?? property.key.value).toString().replaceAll("_", "-"),
            property.value,
          )
    for (const [key, attribute] of element.attrs)
      if (key.startsWith("data-")) pairs.set(key.slice(5), attribute.value)
    return pairs
  }

  // What a label for= names, and where a label or a labelling component holds a control.
  const labels = new Set<string>()
  for (const element of elements)
    if (element.tag === "label" && element.attrs.get("for")) {
      const attribute = element.attrs.get("for")?.value
      const written = text(attribute)
      if (written) labels.add(written)
      if (attribute?.expression) labels.add(slice(attribute.expression))
    }
  const labelling = (element: Element) =>
    element.tag === "label" ||
    (!!element.helper && takesLabel(element.helper)) ||
    value(element, "as") === "label"
  const labelled = (element: Element, name: string | undefined) => {
    const id = element.attrs.get("id")?.value
    return (
      element.ancestors.some(labelling) ||
      has(element, ...NAMING, "label") ||
      (!!id &&
        [text(id), id.expression ? slice(id.expression) : undefined].some(
          (each) => each && labels.has(each),
        )) ||
      (!!name && labels.has(name))
    )
  }

  // Whether what an element holds shows only icons: its text and expressions are blank, and nothing names it.
  const iconOnly = (children: Node[]) => {
    const state = { text: false, named: false, icons: 0 }
    const read = (child: Node) => {
      if (child.type === "JSXText") state.text ||= !!child.value.replace(/&nbsp;|\s/g, "")
      else if (child.type === "JSXFragment") child.children.forEach(read)
      else if (child.type === "JSXExpressionContainer") {
        const expression = child.expression
        if (expression.type === "JSXEmptyExpression") return
        if (expression.type === "JSXElement") read(expression)
        else if (expression.type === "CallExpression" && /icon/i.test(slice(expression.callee)))
          state.icons += 1
        else state.text = true
      } else if (child.type === "JSXElement") {
        const element = byNode.get(child) as Element
        if (
          has(element, ...NAMING, "alt") ||
          /(?:^|\s)sr-only(?:\s|$)/.test(
            tokens(element.attrs.get("class")?.value)
              .map(([token]) => token)
              .join(" "),
          ) ||
          element.tag === "title"
        )
          state.named = true
        if (ICON.test(element.tag)) state.icons += 1
        else element.children.forEach(read)
      }
    }
    children.forEach(read)
    return !state.text && !state.named && state.icons > 0
  }

  for (const element of elements) {
    const { helper, tag } = element
    const intrinsic = !helper && /^[a-z]/.test(tag)
    if (!helper && !intrinsic) continue
    const component = helper ? componentOf(helper) : undefined
    const line = element.line
    const type = value(element, "type")

    const classes = element.attrs.get("class")
    if (classes?.value) {
      const found = tokens(classes.value)
      if (helper) checkClasses(report, found, { kit: [component, helper] })
      else
        checkClasses(report, found, {
          element: tag === "input" && UNNAMED_INPUTS.includes(type ?? "") ? "submit" : tag,
        })
    }
    const data = dataKeys(element)
    const controller = data.get("controller")
    const action = data.get("action")
    if (controller) checkController(report, text(controller), lineOf(element, "data-controller"))
    if (action) {
      checkAction(report, text(action), lineOf(element, "data-action"))
      if (/(?:^|\s)(?:before)?unload@window/.test(text(action) ?? ""))
        report(lineOf(element, "data-action"), "unload", UNLOAD)
    }
    if (helper && wrapper(helper, [...element.attrs.keys()]) !== undefined) {
      const lands = wrapper(helper, [...element.attrs.keys()])
      for (const name of wrappedData([...data.keys()]))
        report(
          lineOf(element, "data"),
          "wrapped_data",
          `\`data: { ${name}: … }\` on ${shown(element)} lands on its <${lands}>, not on the control, so a Stimulus target or action written for the control binds to the wrapper; pass it in \`inputAttributes={{ data: { ${name}: … } }}\`, and allow it only where the wrapper is meant`,
          name,
        )
    }
    if (has(element, "tabindex"))
      checkTabindex(report, value(element, "tabindex"), lineOf(element, "tabindex"))
    for (const name of ["onpaste", "onunload"]) {
      const attribute = element.attrs.get(name)
      if (!attribute) continue
      if (name === "onunload") report(attribute.line, "unload", UNLOAD)
      else if (!attribute.value || /return\s+false|preventDefault/.test(slice(attribute.value)))
        report(attribute.line, "paste_blocked", PASTE)
    }
    if (tag === "html" && !element.attrs.has("lang") && !element.spread) htmlLang(report, line)
    if (value(element, "loading") === "lazy" && value(element, "fetchpriority") === "high")
      lazyPriority(report, line)
    const style = element.attrs.get("style")?.value
    if (style) checkInlineHiding(report, slice(style), lineOf(element, "style"))
    checkWidget(
      report,
      tag,
      value(element, "role"),
      element.attrs.has("popover"),
      line,
      value(element, "data-slot"),
    )
    if (style && /transition(?:-?[pP]roperty)?["']?\s*:\s*["']?all\b/.test(slice(style)))
      report(
        lineOf(element, "style"),
        "transition_all",
        "transition: all animates every property, layout ones too; name the properties",
      )
    if (tag === "progress")
      report(
        line,
        "rebuilt",
        "a hand-made <progress>; use <LcProgress>, or <LcMeter> for a measure",
        "progress",
      )
    if (tag === "meta" && value(element, "name") === "viewport")
      checkViewport(report, value(element, "content"), line)
    if (element.spread) continue

    // A row marked for list motion is matched through a morph by its id: without one, the morph rewrites a deleted row into the next.
    const marker = ["data-motion", "data-lc-motion"].find((name) => element.attrs.has(name))
    if (marker && !element.attrs.has("id") && !["html", "body"].includes(tag))
      report(
        lineOf(element, marker),
        "morph_without_id",
        `\`${marker}\` marks a row that animates through a morph, and the row has no id; give it one (id={\`item-\${item.id}\`}), so a morph keeps the row it means`,
        marker,
      )

    if (tag === "img") {
      const src = value(element, "src")
      if (!element.attrs.has("alt"))
        report(
          line,
          "img_alt",
          '<img> without alt; describe the image, or alt="" for a decorative one',
          src,
        )
      const dimensioned =
        (element.attrs.has("width") && element.attrs.has("height")) ||
        /width[\s\S]*height|height[\s\S]*width/.test(style ? slice(style) : "") ||
        sized(tokens(classes?.value).map(([token]) => token))
      if (!dimensioned)
        report(
          line,
          "img_size",
          "<img> without width and height, so the page shifts as it loads; give its dimensions or use LcImage for an asset. CSS still sets the rendered size",
          src,
        )
    }

    const hidden = element.attrs.get("hidden")
    const skipped =
      (hidden && text(hidden.value) !== "false" && !(hidden.value?.expression?.value === false)) ||
      value(element, "aria-hidden") === "true"
    if (
      intrinsic &&
      ["input", "select", "textarea"].includes(tag) &&
      !(tag === "input" && UNNAMED_INPUTS.includes(type ?? "")) &&
      !skipped
    ) {
      if (tag === "input" && !element.attrs.has("type"))
        report(
          line,
          "input_type",
          "<input> without type; give it one (text, email, …), so the keyboard and autofill fit",
        )
      const kind = tag === "input" ? `<input type="${type ?? "text"}">` : `<${tag}>`
      const name = value(element, "name") ?? value(element, "id")
      checkField(report, line, {
        kind,
        type: type ?? tag,
        name,
        labelled: labelled(element, name),
        placeholder: element.attrs.has("placeholder"),
        autocomplete: element.attrs.has("autocomplete"),
      })
    }
    if (helper && isBareControl(helper) && !skipped) {
      const name = value(element, "name")
      checkField(report, line, {
        kind: `<${tagOf(helper)}>`,
        type: type ?? "text",
        name,
        labelled: labelled(element, name),
        placeholder: element.attrs.has("placeholder"),
        autocomplete: element.attrs.has("autocomplete"),
        kitDefaults: true,
      })
    }

    // An icon-only control without a name.
    if (has(element, ...NAMING)) continue
    if (helper) {
      const iconButton = /^lc_icon_button/.test(helper)
      const bare =
        /button|link/.test(helper) &&
        optionNames(helper).includes("icon") &&
        element.attrs.has("icon") &&
        !element.children.some((child) => child.type !== "JSXText" || child.value.trim())
      if (
        (iconButton && !element.attrs.has("label")) ||
        (!iconButton && bare && !element.attrs.has("label"))
      )
        unnamedIcon(report, line, shown(element))
    } else if (
      (tag === "button" || (tag === "a" && element.attrs.has("href"))) &&
      iconOnly(element.children)
    )
      unnamedIcon(report, line, shown(element))
  }
}
