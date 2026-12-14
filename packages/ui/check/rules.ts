// The checks every source shares, over class tokens, controllers, fields and the page's own rules
// (ViewCheck's ClassChecks). Each takes what it reads and a `report` for where it was found.
import type { Report } from "./finding.ts"
import { LOOK_ROWS, SPACING_STEPS } from "./generated/findings.ts"
import {
  componentWithController,
  contract,
  DISPLAY,
  hasAutocompleteDefault,
  helpersOf,
  isController,
  isRendered,
  namesPart,
  optionFor,
  optionsOf,
  owner,
  PANEL_ACTIONS,
  REMOVED_CONTROLLERS,
  styles,
  tagOf,
} from "./kit.ts"

type Component = NonNullable<ReturnType<typeof owner>>
export type Token = readonly [token: string, line: number]
/** [variants, utility] of a class token, split at colons outside brackets and parentheses. */
export function split(token: string): [string[], string] {
  const parts = [""]
  let depth = 0
  for (const char of token) {
    if ("[(".includes(char)) depth += 1
    if ("])".includes(char)) depth -= 1
    if (depth === 0 && char === ":") parts.push("")
    else parts[parts.length - 1] += char
  }
  const utility = (parts.pop() as string).replace(/^!/, "").replace(/!$/, "").replace(/^-/, "")
  return [parts, utility]
}

/**
 * What a utility on a kit component's class that is look, with the options that give it (spec/view_check.yml). Width,
 * margin, flex and grid placement, order, self-* and position are placement, and pass. Each is flagged on a kit
 * component whose own stylesheet sets that family on its element, which the utility would override.
 */
const LOOKS = LOOK_ROWS.map((row) => ({ ...row, utility: new RegExp(row.utility) }))
export const look = (utility: string) => LOOKS.find((candidate) => candidate.utility.test(utility))

/** A variant that reaches into a component's parts: one that names a kit class, slot or data-lc-* attribute, or, on a kit component with parts, any descendant variant. */
const reaching = (variants: string[], parts: boolean) =>
  variants.some(
    (variant) =>
      namesPart(variant) ||
      (parts && (/^\[&\s*[_>~+]/.test(variant) || variant === "*" || variant === "**")),
  )

/** A plain `hidden`, without another token showing the element at a breakpoint or state. */
function hidden(tokens: string[]) {
  const parts = tokens.map(split)
  return (
    parts.some(([variants, utility]) => variants.length === 0 && utility === "hidden") &&
    !parts.some(([variants, utility]) => variants.length > 0 && DISPLAY.test(utility))
  )
}

/** Focus is the kit's global halo: an app doesn't restate an outline, nor remove it where a fill alone would mark focus. */
function checkFocus(
  report: Report,
  token: string,
  variants: string[],
  utility: string,
  line: number,
) {
  const focus = variants.some((variant) => variant.startsWith("focus"))
  if (
    /^outline-offset-/.test(utility) ||
    /^\[outline(?:-offset)?:/.test(utility) ||
    (focus && /^outline-(?!(?:none|0)$)/.test(utility))
  )
    report(
      line,
      "focus_restated",
      `\`${token}\` restates the focus outline; focus is the kit's global halo, so drop it`,
    )
  else if (variants.includes("focus-visible") && /^outline-(?:none|0)$/.test(utility))
    report(
      line,
      "focus_restated",
      `\`${token}\` removes the focus halo; a fill alone doesn't mark keyboard focus, so keep it; a link inside lc_card(variant: :interactive) with lc_link(stretch: true) shows the ring on the card`,
    )
}

const SPACING_UTILITY = /^(?:gap(?:-[xy])?|space-[xy]|[mp][xytblrse]?)-([1-6])$/
const SPACING_NAMES = "1 tight, 2 related, 3 heading, 4 content, 5 inset, 6 group"

/** A whole number of the spacing scale on a kit component's class, where the kit has a name for the step: fractions, negatives and arbitrary values pass, and so does a utility look_class reports. */
function checkSpacing(
  report: Report,
  token: string,
  variants: string[],
  utility: string,
  line: number,
  rhythmOnly: boolean,
) {
  const step = SPACING_UTILITY.exec(utility)?.[1]
  if (!step || token.split(":").at(-1)?.startsWith("-")) return
  // On an element no component renders, only the spacing between things (gap, space, margin) is the kit's rhythm: padding
  // inside a chip, a cell or a link's focus area is the component's own, and a pseudo-element's offset is a detail.
  if (
    rhythmOnly &&
    (utility.startsWith("p") || variants.some((variant) => PSEUDO_ELEMENTS.has(variant)))
  )
    return
  const replacement = `${variants.map((variant) => `${variant}:`).join("")}${utility.replace(/-\d$/, `-${SPACING_STEPS[step]}`)}`
  report(
    line,
    "spacing_step",
    `\`${token}\` counts the spacing in numbers; the kit names the step, \`${replacement}\` (${SPACING_NAMES}), so one change of its scale moves every page together`,
  )
}

const PSEUDO_ELEMENTS = new Set([
  "before",
  "after",
  "placeholder",
  "file",
  "marker",
  "selection",
  "backdrop",
])

const STACK_BLOCKERS =
  /^(?:items|justify|content|place|grid-cols|grid-rows|auto-cols|auto-rows|flex-row|flex-wrap|flex-nowrap|flex-col-reverse|columns|divide|space)-|^(?:inline-flex|inline-grid)$/
const GAPS = ["tight", "related", "heading", "content", "group", "inset", "section", "region"]

/** A plain element whose class is only a column or a grid and a gap: <LcStack>, which takes the same steps. */
function checkStack(report: Report, tokens: readonly Token[]) {
  const parsed = tokens.map(([token, line]) => ({ line, parts: split(token) }))
  if (
    parsed.some(
      ({ parts: [variants, utility] }) =>
        variants.length > 0 && /^(?:flex|grid|gap|block|hidden)/.test(utility),
    )
  )
    return
  const utilities = parsed.filter(({ parts }) => parts[0].length === 0).map(({ parts }) => parts[1])
  const column =
    (utilities.includes("flex") && utilities.includes("flex-col")) ||
    (utilities.includes("grid") && !utilities.includes("flex"))
  if (!column || utilities.some((utility) => STACK_BLOCKERS.test(utility))) return
  const gap = utilities.find((utility) =>
    /^gap-(?:\d+|tight|related|heading|content|group|inset|section|region)$/.test(utility),
  )
  if (!gap) return
  const size = gap.slice("gap-".length)
  const step = SPACING_STEPS[size] ?? size
  const use = GAPS.includes(step)
    ? `<LcStack gap="${step}">`
    : `<LcStack gap=…> (${GAPS.join(", ")})`
  report(
    parsed.find(({ parts }) => parts[1] === gap)?.line as number,
    "hand_rolled_stack",
    `\`${utilities.includes("grid") ? "grid" : "flex flex-col"} ${gap}\` is a stack written by hand; render it with ${use} (as="section", "ul" or "form" for the element), and class places it. LcStack is flex, so a child's justify-self-* needs self-*`,
    gap,
  )
}

const WIDGETS = {
  details: "a hand-built <details>; use <LcCollapsible>, which keeps its state and motion",
  dialog:
    "a hand-built <dialog>; use <LcDialog> or <LcSheet>, which open with data-lc-dialog-open and keep focus",
  tablist: 'a hand-built role="tablist"; use <LcTabs>, which wires the keys and the selected state',
  popover:
    "a hand-built popover; use <LcPopover>, <LcMenu> or <LcPanel>, which place and dismiss it",
} as const

/** Markup of the shape a component renders, written by hand: <details>, <dialog>, role="tablist", popover. */
export function checkWidget(
  report: Report,
  element: string,
  role: string | undefined,
  popover: boolean,
  line: number,
  slot?: string,
) {
  const kinds: (keyof typeof WIDGETS)[] = []
  if (element === "details" || element === "dialog") kinds.push(element)
  if (role === "tablist") kinds.push("tablist")
  // A FloatingPanel's panel (data-slot="panel") is the kit's base for an app's own panel: a view can't see its controller, so the slot is the marker.
  if (popover && slot !== "panel") kinds.push("popover")
  for (const kind of kinds) report(line, "hand_built_widget", WIDGETS[kind], kind)
}

/** An inline style that hides: the kit's controls set their own display, and the style is the last word on it. */
export function checkInlineHiding(report: Report, style: string | undefined, line: number) {
  if (/(?:^|[;{,"'\s])display["']?\s*:\s*["']?none\b/i.test(style ?? ""))
    report(
      line,
      "hidden_class",
      "an inline `display: none` hides the element past what the kit's controls set and a script can toggle cleanly; use the hidden attribute (hidden on a component, element.hidden in a script)",
      "display:none",
    )
}

const ELEMENTS_WITH_KIT_CLASSES = ["label", "summary", "submit"]

/**
 * The checks on class tokens, on a kit component's class or an element's own. kit: [component, helper] of a kit
 * component; element: the tag of a hand-written element ("submit" for an input that submits), which may carry a kit
 * class only where no component renders it.
 */
export function checkClasses(
  report: Report,
  tokens: readonly Token[],
  where: { kit?: [Component | undefined, string]; element?: string },
) {
  const { kit, element } = where
  const component = kit?.[0]
  const helper = kit?.[1]
  const shown = helper ? `<${tagOf(helper)}>` : "a kit control"
  const names = tokens.map(([token]) => token)
  for (const [token, line] of tokens) {
    const [variants, utility] = split(token)
    const found = look(utility)
    if (reaching(variants, !!component && component.slots.length > 1)) {
      report(
        line,
        "restyle",
        `\`${token}\` reaches into a kit component's parts${helper ? ` (<${tagOf(helper)}>)` : ""}; set its --lc-* variables, or ask the kit for an option`,
      )
    } else if (kit && isRendered(utility)) {
      report(
        line,
        "kit_class",
        `\`${utility}\` is the kit's own class on ${shown}; ${optionFor(utility, component, helper)}`,
      )
    } else if (kit && found && styles(component, found.family)) {
      const fix = optionsOf(helper, found.options)
      report(
        line,
        "look_class",
        `\`${token}\` overrides ${found.says} of ${shown}, which the kit sets; class only places it (width, margin, flex or grid), so ${fix.length ? `use ${fix.join(" or ")}` : "set its --lc-* variables, or ask the kit for an option"}`,
      )
    } else checkSpacing(report, token, variants, utility, line, !kit)
    checkFocus(report, token, variants, utility, line)
    if (utility === "transition-all")
      report(
        line,
        "transition_all",
        `\`${token}\` animates every property, layout ones too; name them (transition-colors, transition-opacity, transition-transform)`,
      )
    if (utility === "animate-spin")
      report(
        line,
        "rebuilt",
        `\`${token}\` spins a hand-made spinner; use <LcSpinner>, or <LcButton busy> for a pending button`,
      )
    if (/^(?!lc-)[a-z][\w-]*$/.test(utility) && /(?:^|-)toasts?(?:-|$)/.test(utility))
      report(
        line,
        "rebuilt",
        `\`${token}\` looks like a hand-made toast; use the kit's toasts (<LcToast>, <LcToastRegion>)`,
      )
  }

  // The kit classes written by hand on one element, in one finding.
  const written =
    kit || (element && ELEMENTS_WITH_KIT_CLASSES.includes(element))
      ? []
      : tokens.filter(([token]) => isRendered(split(token)[1]))
  if (written.length) {
    const owners = [...new Set(written.map(([token]) => owner(token)))]
    report(
      written[0]?.[1] as number,
      "kit_class",
      `\`${written.map(([token]) => token).join(" ")}\` by hand: the ${written.length === 1 ? "class" : "classes"} of ${owners.map((each) => helpersOf(each)).join("; ")}; render the element with the component (a kit class goes by hand only on an element no component renders, such as a <label>)`,
      written.map(([token]) => token).join(" "),
    )
  }

  if (!kit && element && element !== "script") checkStack(report, tokens)

  // A control whose stylesheet sets its display, which a hidden class would fight.
  const displayed = kit
    ? styles(component, "display")
    : names.some((name) => {
        const utility = split(name)[1]
        const owning = owner(utility)
        return owning && isRendered(utility) && styles(owning, "display")
      })
  if (displayed && hidden(names)) {
    const line = (tokens.find(
      ([token]) => split(token)[0].length === 0 && split(token)[1] === "hidden",
    ) ?? tokens[0])?.[1] as number
    report(
      line,
      "hidden_class",
      `\`hidden\` class on ${shown}: the kit's controls set their own display, which a class fights; pass the hidden attribute, set element.hidden in a script, or hide at a breakpoint (hidden sm:inline-flex)`,
    )
  }
}

/** The kit's own controllers only: an lc-* controller the contract doesn't list is the app's own, or rule 3's. */
export function checkController(report: Report, value: string | undefined, line: number) {
  for (const identifier of (value ?? "").split(/\s+/).filter(isController)) {
    if (!contract.controllers.has(identifier)) {
      report(
        line,
        "hand_wired",
        `data-controller="${identifier}" wires the kit's controller by hand; ${REMOVED_CONTROLLERS[identifier]}`,
        identifier,
      )
      continue
    }
    const component = componentWithController(identifier)
    report(
      line,
      "hand_wired",
      `data-controller="${identifier}" wires the kit's controller by hand; render ${helpersOf(component)}, which attaches it. Open a dialog with data-lc-dialog-open="<id>" or openDialog, and reach a menu or popover through its host and panelFor`,
      identifier,
    )
  }
}

export function checkAction(report: Report, value: string | undefined, line: number) {
  for (const [, identifier, action] of (value ?? "").matchAll(
    /(?:->|^|\s)(lc-[\w-]+)#(\w+)/g,
  ) as Iterable<[string, string, string]>) {
    if (!isController(identifier) || contract.actions.has(`${identifier}#${action}`)) continue
    const panel =
      (identifier === "lc-menu" || identifier === "lc-popover") &&
      Object.hasOwn(PANEL_ACTIONS, action)
        ? PANEL_ACTIONS[action]?.(identifier)
        : undefined
    const fix =
      panel ??
      (/^(?:open|show)/.test(action)
        ? 'open a dialog with data-lc-dialog-open="<id>" on the button, or openDialog'
        : /^(?:close|hide|dismiss)/.test(action)
          ? "close it with data-lc-dialog-close on the button (on a form, once it saved), the component's own close part, or closeDialog"
          : "let the component's own trigger run it (a menu or popover through its host and panelFor)")
    report(
      line,
      "hand_wired",
      `\`${identifier}#${action}\` calls the kit's controller by hand; ${fix}`,
    )
  }
}

/** Each autocomplete a field asks for, from its name or type: "email". */
export function autocompleteFor(
  type: string | undefined,
  name: string | undefined,
): string | undefined {
  const words = (name ?? "").toLowerCase().match(/[a-z0-9_]+/g) ?? []
  const leaf = words.at(-1) ?? ""
  const scope = words.at(-2) ?? ""
  if (
    type === "otp" ||
    /^(?:otp|otp_code|one_time_code|one_time_password|totp|verification_code)$/.test(leaf)
  )
    return "one-time-code"
  if (
    type === "password" ||
    /^(?:password|new_password|current_password|password_confirmation)$/.test(leaf)
  )
    return "current-password or new-password"
  if (type === "email" || /(?:^|_)e?mail(?:_address)?$/.test(leaf)) return "email"
  if (type === "tel" || /(?:^|_)(?:phone|tel|telephone|mobile)(?:_number)?$/.test(leaf))
    return "tel"
  if (
    /^(?:address|street|street_address|address_line\d?|postal_code|postcode|zip|zip_code|zipcode|city)$/.test(
      leaf,
    )
  )
    return "street-address, postal-code or address-level2"
  if (
    /^(?:first|last|full|given|family)_?name$/.test(leaf) ||
    (leaf === "name" && /^(?:user|person|profile|account|member|contact|customer)$/.test(scope))
  )
    return "name, given-name or family-name"
  if (leaf === "nickname") return "nickname"
  return undefined
}

const NO_AUTOCOMPLETE = [
  "hidden",
  "submit",
  "button",
  "reset",
  "checkbox",
  "radio",
  "file",
  "range",
  "color",
  "search",
]

export function checkField(
  report: Report,
  line: number,
  field: {
    kind: string
    type: string | undefined
    name: string | undefined
    labelled: boolean
    placeholder: boolean
    autocomplete: boolean
    kitDefaults?: boolean
  },
) {
  const { kind, type, name } = field
  if (!field.labelled) {
    if (field.placeholder)
      report(
        line,
        "placeholder_label",
        `${kind}'s placeholder is its only label, and it goes as the person types; label it (<LcField>, <label for>, a wrapping <label>, or aria-label)`,
        name,
      )
    else
      report(
        line,
        "unlabelled",
        `${kind} has no label; label it (<LcField>, <label for>, a wrapping <label>, aria-label or aria-labelledby)`,
        name,
      )
  }
  let wanted = NO_AUTOCOMPLETE.includes(type ?? "") ? undefined : autocompleteFor(type, name)
  if (field.kitDefaults && hasAutocompleteDefault(type ?? "")) wanted = undefined
  if (wanted && !field.autocomplete)
    report(
      line,
      "autocomplete",
      `${kind} (${[type, name].filter(Boolean).join(" ")}) asks for personal data without autocomplete; add autocomplete="${wanted}" so the browser can fill it`,
      name,
    )
}

export function checkTabindex(report: Report, value: string | undefined, line: number) {
  const text = value?.trim() ?? ""
  if (/^\d+$/.test(text) && Number(text) > 0)
    report(
      line,
      "tabindex",
      `tabindex="${value}" moves the element ahead of the page's order; use 0 (or -1), and order the markup instead`,
      text,
    )
}

export function checkViewport(report: Report, content: string | undefined, line: number) {
  if (!/user-scalable\s*=\s*(?:no|0)|maximum-scale/i.test(content ?? "")) return
  const shown = content?.match(/user-scalable\s*=\s*\w+|maximum-scale\s*=\s*[\d.]+/i)?.[0]
  report(
    line,
    "viewport_zoom",
    `the viewport stops people zooming (${shown}); write width=device-width, initial-scale=1 alone`,
    undefined,
  )
}

export const unnamedIcon = (report: Report, line: number, kind: string) =>
  report(
    line,
    "unnamed_icon",
    `${kind} shows only an icon and has no name; use <LcIconButton>, which takes the name as its label, or add aria-label`,
  )

export const htmlLang = (report: Report, line: number) =>
  report(
    line,
    "html_lang",
    "<html> has no lang: browsers pick the font for Han characters from it (without it Japanese kanji can come out in a Chinese or Korean face), screen readers pick the voice and the spellchecker the dictionary; write lang={I18n.locale}",
  )

export const lazyPriority = (report: Report, line: number) =>
  report(
    line,
    "lazy_priority",
    'loading="lazy" with fetchpriority="high": the image that should load first waits for layout; drop loading="lazy"',
  )

/**
 * Whether classes give an image both dimensions: size-*, w-* with h-* or aspect-*. An auto
 * (h-auto, w-auto) takes its size from the file, so it gives none.
 */
export function sized(names: readonly string[]): boolean {
  const utilities = names.map((name) => split(name)[1]).filter((name) => !name.endsWith("-auto"))
  return (
    utilities.some((name) => name.startsWith("size-")) ||
    (utilities.some((name) => /^(?:w|min-w|max-w)-/.test(name)) &&
      utilities.some((name) => /^(?:h|min-h|max-h|aspect)-/.test(name)))
  )
}

export const PASTE =
  "onpaste blocks pasting, which password managers and people with motor impairments need; let paste through"
export const UNLOAD =
  "an unload listener keeps the page out of the back-forward cache; listen for pagehide"
