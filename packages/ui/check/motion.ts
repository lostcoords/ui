// The motion in a built stylesheet held to the Motion guide (https://ui.lostcoords.com/motion), as
// Lostcoords::Ui::MotionCheck holds an app's: the same kinds, keys and fixes (spec/view_check.yml lists them).
//
//   checkMotion(css, { allow: { "hover_fade_in:.panel:hover": "a link's colour, read at a glance" } })
//
// allow maps a finding's key ("kind:selector") to the reason it may stay; an entry no rule needs any more is a
// finding itself (stale_allow), so an allowlist can only shrink.
import {
  type Built,
  type BuiltRule,
  type Declaration,
  normalize,
  readBuilt,
  splitTop,
} from "./built.ts"

export const MAX_MS = 400
/** What the guide lets run longer than MAX_MS. */
const LONG_TOKENS = ["--lc-duration-sheet", "--lc-duration-sheet-exit", "--lc-duration-highlight"]
const COLOUR_PROPERTIES = [
  "color",
  "background",
  "background-color",
  "border-color",
  "outline-color",
  "fill",
  "stroke",
  "box-shadow",
  "text-decoration-color",
]
const MOVING_PROPERTIES = ["translate", "scale", "rotate", "transform", "height", "max-height"]
const TRANSITION_PROPERTIES = [
  ...MOVING_PROPERTIES,
  "width",
  "max-width",
  "inline-size",
  "block-size",
]
const COVERED: Record<string, string[]> = {
  background: ["background", "background-color"],
  "background-color": ["background", "background-color"],
  color: ["color"],
}

export type MotionKind =
  | "long_duration"
  | "literal_duration"
  | "hover_fade_in"
  | "linear"
  | "ease_in"
  | "reduced_motion"
  | "forced_duration"
  | "guessed_cap"
  | "stale_allow"

const FIXES: Record<MotionKind, string> = {
  long_duration:
    "use a duration token at 400ms or less (--lc-duration-row, --lc-duration-hover-out), or --lc-duration-sheet for a sheet and --lc-duration-highlight for a colour wash",
  literal_duration:
    "write the duration token that fits (var(--lc-duration-hover-out), or duration-(--lc-duration-hover-out) in Tailwind)",
  hover_fade_in:
    "set transition-duration: 0s on the :hover and :active rule (hover:duration-0 in Tailwind), so the fill is instant in and fades out",
  linear:
    "use var(--lc-ease-standard) for a move on screen, or var(--lc-ease-decelerate) for an enter; linear is for constant motion, a loop that is infinite",
  ease_in: "use var(--lc-ease-decelerate) for an enter; ease-in starts slow, which reads as lag",
  reduced_motion:
    "put movement under motion-safe or use motion-reduce to stop the animation or transition, keeping only colour and opacity fades",
  forced_duration:
    "drop the reset; stop each moving animation under prefers-reduced-motion: reduce and keep colour and opacity fades of 100ms or less",
  guessed_cap:
    "animate to a measured height in a custom property, or use interpolate-size: allow-keywords behind @supports",
  stale_allow: "delete it from the allowlist",
}

const COSTS: Record<MotionKind, (detail: string) => string> = {
  long_duration: (detail) => `runs ${detail}, over ${MAX_MS}ms, so a person waits on it`,
  literal_duration: (detail) => `writes its duration as ${detail}, which no setting reaches`,
  hover_fade_in: (detail) => `fades its ${detail} in on hover or press, which reads as lag`,
  linear: (detail) => `uses linear on ${detail}, which only suits constant motion`,
  ease_in: (detail) => `uses ease-in on an enter (${detail}), which starts slow`,
  reduced_motion: (detail) => `moves with ${detail} for a person who asked for reduced motion`,
  forced_duration: (detail) =>
    `sets ${detail} with !important, a reset that doesn't stop motion started from JavaScript`,
  guessed_cap: (detail) =>
    `animates max-height to ${detail}, a cap that is rarely the height of the content`,
  stale_allow: () => "is allowed, but no rule in the stylesheet needs it any more",
}

export interface MotionFinding {
  kind: MotionKind
  selector: string
  detail: string | undefined
  atRules: string[]
  /** What accepts it in the allow list: "motion:kind:selector". */
  key: string
  message: string
}

const layered = (atRules: string[]) =>
  atRules.filter((rule) => !/^@layer (?:theme|base|components|utilities)$/.test(rule)).join(" ")

function make(
  kind: MotionKind,
  selector: string,
  detail: string | undefined,
  atRules: string[],
): MotionFinding {
  const key = `${kind}:${selector}`
  const where = layered(atRules)
  const message =
    kind === "stale_allow"
      ? `\`${selector}\` ${COSTS[kind]("")}; ${FIXES[kind]}`
      : `\`${selector}\`${where ? ` in ${where}` : ""} ${COSTS[kind](detail ?? "")}; ${FIXES[kind]} (allow: "motion:${key}")`
  return { kind, selector, detail, atRules, key, message }
}

/** The kit's own layers, which its own test holds. */
export const isKitLayer = (atRules: string[]) =>
  /^components\.lc(?:-context)?(?:\.|$)/.test(
    atRules.flatMap((rule) => /^@layer\s+([\w.-]+)$/.exec(rule)?.[1] ?? []).join("."),
  )

const milliseconds = (text: string) =>
  [...text.matchAll(/(?<![\w.-])(-?\d*\.?\d+)(ms|s)(?![\w-])/g)].map(
    (match) => Number(match[1]) * (match[2] === "s" ? 1000 : 1),
  )
const words = (item: string) => splitTop(item, " ")
const declared = (rule: BuiltRule, property: string): Declaration | undefined =>
  [...rule.declarations].reverse().find(([name]) => name === property)

/** The findings in a built stylesheet. skipKit leaves out the kit's own layers. */
export function checkMotion(
  css: string,
  { allow = {}, skipKit = false }: { allow?: Record<string, string>; skipKit?: boolean } = {},
): MotionFinding[] {
  const unexplained = Object.entries(allow).filter(
    ([, reason]) => typeof reason !== "string" || !reason.trim(),
  )
  if (unexplained.length)
    throw new Error(
      `Give each allowed finding the reason it may stay: ${unexplained.map(([key]) => key).join(", ")}`,
    )
  const allowed = new Set(
    Object.keys(allow).map((key) => {
      const [kind, ...selector] = key.split(":")
      return `${kind}:${normalize(selector.join(":"))}`
    }),
  )
  const built: Built = readBuilt(css)
  const { rules, keyframes } = built
  const variables = new Map<string, string>(
    rules
      .filter((rule) =>
        rule.selectors.some((selector) =>
          [":root", "html", ":root,:host", ":host"].includes(selector),
        ),
      )
      .flatMap((rule) => rule.declarations.filter(([name]) => name.startsWith("--")))
      .map(([name, value]) => [name, value]),
  )
  const resolve = (text: string, depth = 0): string =>
    depth > 6
      ? text
      : text.replace(
          /var\(\s*(--[\w-]+)\s*(?:,\s*((?:[^()]|\([^()]*\))*))?\)/g,
          (token: string, name: string, fallback?: string) => {
            // Preserve unknown durations so a delay or the next duration cannot take their place.
            const value = variables.get(name) ?? fallback
            return value === undefined ? token : resolve(value, depth + 1)
          },
        )
  const items = (rule: BuiltRule, ...properties: string[]) =>
    properties
      .flatMap((property) => declared(rule, property)?.[1] ?? [])
      .flatMap((value) => splitTop(value, ","))
      .map((item) => [item, resolve(item)] as const)

  const found: MotionFinding[] = []
  const report = (kind: MotionKind, rule: BuiltRule, detail: string, only?: string) => {
    for (const selector of rule.selectors)
      if (only === undefined || selector === only)
        found.push(make(kind, selector, detail, rule.atRules))
  }
  const looping = (rule: BuiltRule, resolved: string) =>
    resolved.split(/\s+/).includes("infinite") ||
    declared(rule, "animation-iteration-count")?.[1] === "infinite"

  // An animation whose keyframes change only colour: a highlight.
  const colourOnly = (resolved: string) => {
    const names = words(resolved).filter((word) => keyframes.has(word))
    return (
      names.length > 0 &&
      names.every((name) => {
        const properties = (keyframes.get(name) ?? []).flatMap(([, declarations]) =>
          declarations.map(([property]) => property),
        )
        return (
          properties.length > 0 &&
          properties.every(
            (property) => COLOUR_PROPERTIES.includes(property) || property.startsWith("--"),
          )
        )
      })
    )
  }

  const durations = (rule: BuiltRule) => {
    const timed = ["transition", "transition-duration", "animation-duration", "animation"]
      .flatMap((property) => items(rule, property))
      .map(([raw, resolved]) => [raw, resolved, milliseconds(resolved)[0]] as const)
    for (const [raw, resolved, duration] of timed) {
      if (duration === undefined) continue
      if (rule.declarations.some(([name, , important]) => important && name.endsWith("-duration")))
        continue
      const loops = looping(rule, resolved)
      const tokened = LONG_TOKENS.some((name) => raw.includes(name))
      if (duration > MAX_MS && !loops && !tokened && !colourOnly(resolved)) {
        const text = raw.trim()
        report(
          "long_duration",
          rule,
          text.includes("var(") ? `${text} (${Math.round(duration)}ms)` : text,
        )
      }
      if (
        duration > 1 &&
        !raw.includes("var(") &&
        !loops &&
        !rule.atRules.includes("@layer utilities")
      )
        report("literal_duration", rule, /(?<![\w.-])-?\d*\.?\d+m?s(?![\w-])/.exec(raw)?.[0] ?? raw)
    }
  }

  const curves = (rule: BuiltRule) => {
    for (const [, resolved] of items(rule, "transition", "transition-timing-function"))
      if (words(resolved.replaceAll(",", " ")).includes("linear"))
        report("linear", rule, "a transition")
    for (const [raw, resolved] of items(rule, "animation", "animation-timing-function")) {
      const tokens = words(resolved)
      if (
        declared(rule, "animation-timeline") ||
        tokens.includes("infinite") ||
        declared(rule, "animation-iteration-count")?.[1] === "infinite"
      )
        continue
      if (tokens.includes("linear")) report("linear", rule, "an animation")
      const entering = tokens.some((word) =>
        (keyframes.get(word) ?? []).some(
          ([selector, declarations]) =>
            ["from", "0%"].includes(selector) &&
            declarations.some(
              ([name, value]) => name === "opacity" && Number.parseFloat(value) === 0,
            ),
        ),
      )
      if (entering && tokens.includes("ease-in")) report("ease_in", rule, raw.trim())
    }
  }

  const moves = (declarations: Declaration[]) =>
    declarations.some(
      ([name, value]) =>
        (MOVING_PROPERTIES.includes(name) && value !== "none") ||
        (name === "filter" && value.includes("blur")),
    )
  const withoutState = (text: string) =>
    text.replace(
      /:(?:hover|active|focus-visible|focus|where|is|not)\((?:[^()]|\([^()]*\))*\)|:(?:hover|active|focus-visible|focus|disabled|enabled)(?![\w-])|\[[^\]]*\]/g,
      "",
    )
  const motionSafe = (rule: BuiltRule) =>
    rule.atRules.some((at) => /prefers-reduced-motion:\s*no-preference\b/.test(at))
  // Match motion-reduce rules per selector, including the kit's compiled app variant.
  // At rest a button may declare a transition whose only lift is under motion-safe:hover.
  const reducedRules = new Map<string, BuiltRule[]>()
  const guardedPoses = new Map<string, boolean>()
  const pose = (selector: string, property: string) => `${property} ${withoutState(selector)}`
  for (const rule of rules) {
    const device = rule.atRules.some((at) => /prefers-reduced-motion:\s*reduce\b/.test(at))
    for (const selector of rule.selectors) {
      const base = selector.replace(
        /^(?:html|:root)\[data-motion=["']?(?:reduced|none)["']?\]\s*|:where\(html\[data-motion=["']?(?:reduced|none)["']?\] \*\)/,
        "",
      )
      if (device || base !== selector)
        reducedRules.set(base, [...(reducedRules.get(base) ?? []), rule])
      for (const [property] of rule.declarations) {
        if (!TRANSITION_PROPERTIES.includes(property)) continue
        const key = pose(selector, property)
        guardedPoses.set(key, (guardedPoses.get(key) ?? true) && motionSafe(rule))
      }
    }
  }
  const stopsAnimation = (rule: BuiltRule) =>
    rule.declarations.some(
      ([name, value]) =>
        ["animation", "animation-name"].includes(name) && value.split(/\s+/)[0] === "none",
    )
  // Shorthands reset both lists. Only durations known at build time count.
  const transitions = (rule: BuiltRule) => {
    let properties: string[] | undefined
    let durations: (number | undefined)[] | undefined
    for (const [name, value] of rule.declarations) {
      if (!["transition", "transition-property", "transition-duration"].includes(name)) continue
      const list = splitTop(resolve(value), ",")
      if (list.length === 0) continue
      if (name !== "transition-duration")
        properties = list.map(
          (item) =>
            words(item).find((word) => TRANSITION_PROPERTIES.includes(word)) ??
            words(item)[0] ??
            "",
        )
      if (name !== "transition-property")
        durations = list.map((item) => {
          const time = words(item).find((word) => /^(?:\d*\.?\d+m?s|(?:calc|var)\()/.test(word))
          return time && !time.includes("(") ? milliseconds(time)[0] : undefined
        })
    }
    return { properties, durations }
  }
  const stopsTransition = (rule: BuiltRule) => {
    const { properties, durations } = transitions(rule)
    return (
      durations?.every((ms) => ms === 0) ||
      properties?.every(
        (property) => property !== "all" && !TRANSITION_PROPERTIES.includes(property),
      )
    )
  }
  const reduced = (rule: BuiltRule) => {
    if (motionSafe(rule) || rule.atRules.includes("@layer utilities")) return
    for (const [, resolved] of items(rule, "animation")) {
      const tokens = words(resolved.replaceAll(",", " "))
      if (tokens.includes("infinite") || tokens.includes("none")) continue
      const moving = tokens.filter((word) =>
        (keyframes.get(word) ?? []).some(([, declarations]) => moves(declarations)),
      )
      if (moving.length === 0) continue
      for (const selector of rule.selectors)
        if (!reducedRules.get(selector)?.some(stopsAnimation))
          report("reduced_motion", rule, moving.join(", "), selector)
    }
    const { properties, durations } = transitions(rule)
    if (!properties || !durations) return
    const moving = properties.filter(
      (property, index) =>
        TRANSITION_PROPERTIES.includes(property) && (durations[index % durations.length] ?? 0) > 0,
    )
    if (moving.length === 0) return
    for (const selector of rule.selectors) {
      const unguarded = moving.filter((property) => !guardedPoses.get(pose(selector, property)))
      if (unguarded.length === 0 || reducedRules.get(selector)?.some(stopsTransition)) continue
      report("reduced_motion", rule, unguarded.join(", "), selector)
    }
  }

  const forced = (rule: BuiltRule) => {
    for (const [name, value, important] of rule.declarations) {
      if (!important || !["animation-duration", "transition-duration"].includes(name)) continue
      if (milliseconds(value).some((ms) => ms <= 1) && !value.includes("var("))
        report("forced_duration", rule, `${name}: ${value}`)
    }
  }

  const caps = (rule: BuiltRule) => {
    const properties = items(rule, "transition", "transition-property").flatMap(([, resolved]) =>
      words(resolved.replaceAll(",", " ")),
    )
    if (
      properties.includes("max-height") &&
      !rule.declarations.some(([name]) => name === "interpolate-size")
    )
      report("guessed_cap", rule, "a transition")
  }

  // A rule is instant when it sets a zero duration itself, or a rule of the same selector does: the minifier splits a
  // colour with a fallback into rules of its own, and the duration stays in one.
  const zero = (other: BuiltRule) => {
    const duration =
      declared(other, "transition-duration")?.[1] ?? declared(other, "transition")?.[1]
    return duration !== undefined && milliseconds(resolve(duration))[0] === 0
  }
  const instant = (rule: BuiltRule) =>
    zero(rule) ||
    rules.some(
      (other) =>
        other.atRules.every((at) => rule.atRules.includes(at)) &&
        rule.selectors.every((selector) => other.selectors.includes(selector)) &&
        zero(other),
    )
  // Whether base is the selector of the element selector styles, without the :hover or :active, with the same
  // ancestors and a subset of its classes.
  const baseOf = (base: string, selector: string) => {
    const split = (text: string): [string, string] => {
      const at = Math.max(...[" ", ">", "+", "~"].map((char) => text.lastIndexOf(char)))
      return [text.slice(0, Math.max(at, 0)), text.slice(at + 1)]
    }
    const [baseContext, baseSubject] = split(withoutState(base))
    const [context, subject] = split(withoutState(selector))
    if (!baseSubject || baseSubject.includes(":") || baseContext !== context) return false
    const classes = (text: string) => text.match(/[.#][\w-]+/g) ?? []
    const tag = (text: string) => /^[a-z][\w-]*/.exec(text)?.[0]
    return (
      classes(baseSubject).every((name) => classes(subject).includes(name)) &&
      (tag(baseSubject) === undefined || tag(baseSubject) === tag(subject))
    )
  }
  // Whether the rule's transition carries any of the properties, over a duration above 0.
  const fades = (rule: BuiltRule, properties: string[]) => {
    const pairs = items(rule, "transition").map(
      ([, resolved]) => [words(resolved)[0], milliseconds(resolved)[0]] as const,
    )
    let list = pairs.filter(([name, ms]) => name && ms !== 0).map(([name]) => name as string)
    const longhand = declared(rule, "transition-property")?.[1]
    if (longhand) {
      const duration = milliseconds(resolve(declared(rule, "transition-duration")?.[1] ?? ""))
      if (!(duration.length > 0 && duration.every((ms) => ms === 0)))
        list = [...list, ...splitTop(longhand, ",")]
    }
    return list.some(
      (name) =>
        ["all", "color", "colors", "background", "background-color"].includes(name) &&
        (name === "all" ||
          name === "colors" ||
          properties.some((property) => COVERED[property]?.includes(name)) ||
          (name === "background-color" && properties.includes("background"))),
    )
  }
  const transitioning = rules.filter((base) =>
    base.declarations.some(([name]) => name.startsWith("transition")),
  )
  // A :hover or :active rule that sets a colour, on an element a transition of that colour covers.
  const hover = (rule: BuiltRule) => {
    const changed = rule.declarations.map(([name]) => name).filter((name) => name in COVERED)
    if (changed.length === 0 || instant(rule)) return
    for (const selector of rule.selectors) {
      const subject = selector.split(/[ >+~]/).at(-1)
      if (!subject || !/:(?:hover|active)(?![\w-])/.test(subject)) continue
      if (
        transitioning.some(
          (base) => base.selectors.some((each) => baseOf(each, selector)) && fades(base, changed),
        )
      )
        report("hover_fade_in", rule, [...new Set(changed)].join(" and "), selector)
    }
  }

  for (const rule of rules) {
    if (skipKit && isKitLayer(rule.atRules)) continue
    durations(rule)
    curves(rule)
    reduced(rule)
    forced(rule)
    caps(rule)
    hover(rule)
  }
  const unique = [
    ...new Map(
      found.map((each) => [`${each.key}|${each.detail}|${each.atRules.join()}`, each]),
    ).values(),
  ]
  const needed = new Set(unique.map((each) => each.key).filter((key) => allowed.has(key)))
  const kept = unique.filter((each) => !allowed.has(each.key))
  return [
    ...kept,
    ...[...allowed]
      .filter((key) => !needed.has(key))
      .map((key) => make("stale_allow", key, undefined, [])),
  ]
}
