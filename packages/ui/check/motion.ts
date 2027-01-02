// The motion in a built stylesheet that leaves someone out or misfires (https://ui.lostcoords.com/motion), as
// Lostcoords::Ui::MotionCheck holds an app's: the same kinds, keys and fixes (spec/view_check.yml lists them).
//
//   checkMotion(css, { allow: { "reduced_motion:.panel": "its script reads the setting" } })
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

const MOVING_PROPERTIES = ["translate", "scale", "rotate", "transform", "height", "max-height"]
const TRANSITION_PROPERTIES = [
  ...MOVING_PROPERTIES,
  "width",
  "max-width",
  "inline-size",
  "block-size",
]

export type MotionKind = "reduced_motion" | "forced_duration" | "guessed_cap" | "stale_allow"

const FIXES: Record<MotionKind, string> = {
  reduced_motion:
    "put movement under motion-safe or use motion-reduce to stop the animation or transition, keeping only colour and opacity fades",
  forced_duration:
    "drop the reset; stop each moving animation under prefers-reduced-motion: reduce and keep colour and opacity fades of 100ms or less",
  guessed_cap:
    "animate to a measured height in a custom property, or use interpolate-size: allow-keywords behind @supports",
  stale_allow: "delete it from the allowlist",
}

const COSTS: Record<MotionKind, (detail: string) => string> = {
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

  for (const rule of rules) {
    if (skipKit && isKitLayer(rule.atRules)) continue
    reduced(rule)
    forced(rule)
    caps(rule)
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
