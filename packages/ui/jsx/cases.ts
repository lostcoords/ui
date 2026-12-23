// The TypeScript renderer's reading of a case (spec/cases): the runners of the conformance test and the fuzzer render
// through it. A case spells its props as Ruby does, snake_case: `camel` below is where they become the components'
// camelCase, the only place.
import { setSystemTime } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { specs } from "./generated/specs.ts"
import type { ImageAsset } from "./host.ts"
import { type Html, raw } from "./jsx.ts"
import { normalize } from "./normalize.ts"
import { connectLocale } from "./translate.ts"

const components = (await import("./index.ts")) as unknown as Record<
  string,
  (props: Record<string, unknown>) => Html
>

// What a Rails helper reads from the engine and a server supplies: the emoji catalog's names (English).
const emojiNames = Bun.YAML.parse(
  readFileSync(join(import.meta.dir, "../../../config/emoji_search_names.yml"), "utf8"),
) as Record<string, string>
// The icons an app keeps in app/assets/icons (Icons.app): the docs app's, which the cases may name.
const appIcons = join(import.meta.dir, "../../../test/dummy/app/assets/icons")
const { registerIcons } = await import("./components/icon.tsx")
const icons = Object.fromEntries(
  readdirSync(appIcons)
    .filter((file) => file.endsWith(".svg"))
    .map((file) => [file.slice(0, -4), readFileSync(join(appIcons, file), "utf8")]),
)
const { connectHost } = await import("./host.ts")
// The dummy app's Propshaft URLs and intrinsic sizes, supplied as a TypeScript host's asset manifest.
export const caseImages = new Map<string, ImageAsset>([
  ["sample-bar.svg", { src: "/assets/sample-bar-5ad0f1f7.svg", width: 120, height: 40 }],
  ["cafe-400.webp", { src: "/assets/cafe-400-a97ba3e5.webp", width: 400, height: 300 }],
  ["cafe-window.webp", { src: "/assets/cafe-window-dd5d6e6c.webp", width: 1200, height: 630 }],
  ["moon.svg", { src: "/assets/moon-00b93a61.svg", width: 80, height: 80 }],
  ["sun.svg", { src: "/assets/sun-70c0d74d.svg", width: 80, height: 80 }],
  ["sunrise.svg", { src: "/assets/sunrise-f036fb0f.svg", width: 320, height: 164 }],
  ["twilight.svg", { src: "/assets/twilight-7ff19d37.svg", width: 320, height: 164 }],
])

/** Each suite supplies the dummy app's assets independently of test order. */
export const connectCaseHost = ({ catalogPath }: { catalogPath?: string } = {}) => {
  registerIcons(icons)
  connectHost(() => ({
    catalogPath,
    emojiName: (emoji: string) => emojiNames[emoji] ?? emoji,
    image: (source) => caseImages.get(source),
  }))
}

export const casesDirectory = join(import.meta.dir, "../../../spec/cases")
export type Content = string | Node[]
export type Node =
  | string
  | { helper: string; args?: unknown[]; props?: Record<string, unknown>; content?: Content }
  | { part: string; args?: unknown[]; props?: Record<string, unknown>; content?: Content }
export type Case = {
  name: string
  helper?: string
  args?: unknown[]
  props?: Record<string, unknown>
  content?: Content
  /** The locale it renders in (en when omitted). */
  locale?: string
  /** The moment "now" is, as an ISO 8601 string. */
  now?: string
}

/** A prop or argument as the case file spells it: { html } is markup the caller vouches for, { time } a moment. */
const revive = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(revive)
  if (value && typeof value === "object") {
    const keys = Object.keys(value)
    if (keys.length === 1 && keys[0] === "html") return raw((value as { html: string }).html)
    if (keys.length === 1 && keys[0] === "time") return new Date((value as { time: string }).time)
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, revive(inner)]))
  }
  return value
}
export const camel = (name: string) =>
  name.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase())
export const pascal = (name: string) => camel(`_${name}`)

/** A taker's spec: a helper's, or a part's in the component that has it, else in any. */
function takerOf(component: string, name: string) {
  return (
    specs[component]?.takers[name] ??
    Object.values(specs).find((spec) => spec.takers[name])?.takers[name]
  )
}

/** The props a case gives: its props camelCased, its positional arguments by the names the spec lists, and its content as children (after the argument that is the children, if there is one). */
export function call(
  component: string,
  name: string,
  node: Omit<Case, "name">,
  owner: string,
  within = "",
) {
  const taker = takerOf(component, name)
  const block = node.content !== undefined
  const names = (block && taker?.withBlock) || taker?.arguments || []
  const props = Object.fromEntries(
    Object.entries(node.props ?? {}).map(([key, value]) => [camel(key), revive(value)]),
  )
  const children: unknown[] = []
  node.args?.map(revive).forEach((value, index) => {
    if (names[index] === "children") children.push(value)
    else if (value !== null) props[names[index] as string] = value
  })
  if (block) {
    const content = node.content as Content
    children.push(
      taker?.yields
        ? () => nodes(component, content, owner)
        : nodes(component, content, taker?.partsOf ?? owner, within || name),
    )
  }
  return {
    ...props,
    ...(children.length === 0 ? {} : { children: children.length === 1 ? children[0] : children }),
  }
}

/** A node of the content: HTML as it is, another helper, or a part, which is a static member of the component that owns it. */
function nodes(component: string, content: Content, owner: string, within = ""): unknown {
  if (typeof content === "string") return raw(content)
  return content.map((node) => {
    if (typeof node === "string") return raw(node)
    const isHelper = "helper" in node
    const members = components[owner] as unknown as
      | Record<string, (props: unknown) => Html>
      | undefined
    // A part inside another part may be that part's own (a dock menu's action is MenuAction).
    const own = !isHelper && within ? pascal(`${within}_${node.part}`) : ""
    const name = own && members?.[own] ? own : pascal(isHelper ? node.helper : node.part)
    const part = isHelper ? components[name] : members?.[name]
    if (!part) throw new Error(`There is no ${isHelper ? name : `${owner}.${name}`}`)
    return part(call(component, name, node, isHelper ? name : owner))
  })
}

/** The helper a case renders: its own, or its component's first. */
export const helperOf = (component: string, kase: Pick<Case, "helper">) =>
  kase.helper ? pascal(kase.helper) : specs[component]?.helpers[0]

/** Whether this renderer has the helper a case calls. */
export const renders = (component: string, kase: Pick<Case, "helper">) => {
  const name = helperOf(component, kase)
  return Boolean(name && typeof components[name] === "function")
}

/** The HTML the case writes, normalized: what spec/cases/expected holds. */
export function renderCase(component: string, kase: Omit<Case, "name">): string {
  const name = helperOf(component, kase) as string
  const render = components[name] as (props: unknown) => Html
  connectLocale(() => kase.locale ?? "en")
  if (kase.now) setSystemTime(new Date(kase.now))
  try {
    return normalize(render(call(component, name, kase, name)).toString())
  } finally {
    connectLocale(() => "en")
    setSystemTime()
  }
}

/** Every component's case file. */
export function caseFiles() {
  return readdirSync(casesDirectory)
    .filter((name) => name.endsWith(".yml") && name !== "normalize.yml")
    .sort()
    .map(
      (file) =>
        Bun.YAML.parse(readFileSync(join(casesDirectory, file), "utf8")) as {
          component: string
          cases: Case[]
        },
    )
}

export { components }
