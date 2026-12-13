// The renderers checked against each other: random valid calls of every helper, drawn from what spec/components declare
// (each option's values, its flags, its required ones) and from mutations of the hand-written cases, rendered by Ruby
// (the reference, a long-lived `bin/spec --serve`) and by this renderer. They must agree: the same normalized HTML, or
// both refuse the call. Ruby's output must also hold the invariants below. A failure prints the seed, the shrunk case as
// YAML to paste into spec/cases, and what differed.
//
//   FUZZ_SEED=7 FUZZ_RUNS=500 bun test packages/ui/jsx/fuzz.test.ts
//
// bin/test runs a fixed seed with few runs; bin/ci a random seed (FUZZ_SEED=random) with more.
import { afterAll, beforeAll, describe, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import fc from "fast-check"
import { kit } from "../check/generated/kit.ts"
import { type Case, caseFiles, connectCaseHost, helperOf, renderCase, renders } from "./cases.ts"
import { specs } from "./generated/specs.ts"
import { shared } from "./hosts.ts"
import type { OptionSpec } from "./spec.ts"

const root = join(import.meta.dir, "../../..")
const seedText = process.env.FUZZ_SEED ?? "20261213"
const seed = seedText === "random" ? Math.floor(Math.random() * 2 ** 31) : Number(seedText)
const runs = Number(process.env.FUZZ_RUNS ?? 20)

// --- Ruby, as a process: one JSON line in, one out.
type Reply = { id: number; html?: string; error?: string }
let server: ReturnType<typeof Bun.spawn<"pipe", "pipe", "inherit">>
let ids = 0
const waiting = new Map<number, (reply: Reply) => void>()
let ready: () => void

async function listen() {
  const decoder = new TextDecoder()
  let buffer = ""
  for await (const chunk of server.stdout) {
    buffer += decoder.decode(chunk)
    for (let end = buffer.indexOf("\n"); end >= 0; end = buffer.indexOf("\n")) {
      const reply = JSON.parse(buffer.slice(0, end)) as Reply & { ready?: true }
      buffer = buffer.slice(end + 1)
      if (reply.ready) ready()
      else waiting.get(reply.id)?.(reply)
    }
  }
}

function ruby(component: string, kase: Omit<Case, "name">) {
  const id = ++ids
  return new Promise<Reply>((resolve) => {
    waiting.set(id, resolve)
    server.stdin.write(`${JSON.stringify({ id, component, case: kase })}\n`)
    server.stdin.flush()
  })
}

beforeAll(async () => {
  connectCaseHost()
  server = Bun.spawn(["bin/spec", "--serve"], {
    cwd: root,
    stdin: "pipe",
    stdout: "pipe",
    stderr: "inherit",
  })
  const booted = new Promise<void>((resolve) => {
    ready = resolve
  })
  void listen()
  await booted
}, 120_000)
afterAll(() => server?.kill())

// --- What a valid call is.
const snake = (name: string) =>
  name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`).replace(/^_/, "")
// Text an option with no values may take (a tag name, an icon, an id must stay valid), and text that is shown, which may carry markup.
const words = fc.constantFrom("Sample", "plus", "x-1")
const paths = fc.constant("/path")
const tags = fc.constantFrom("div", "section", "span")
const shown = fc.constantFrom("Sample", "Two words", 'A "quoted" & <b>tag</b>', "  padded  ")
const SHOWN = new Set(["children", "title", "label", "text", "message", "description"])

type Declared = { name: string; type?: string; only?: string[] }
/** The TypeScript type spec/components gives an option, which says what a value without values: looks like. */
function typeOf(component: string, helper: string, name: string) {
  const { options = [] } = Bun.YAML.parse(
    readFileSync(join(root, "spec/components", `${component}.yml`), "utf8"),
  ) as { options?: Declared[] }
  const named = options.filter(
    (option) => snake(option.name) === snake(name) || option.name === snake(name),
  )
  return (
    named.find((option) => option.only?.includes(snake(helper))) ??
    named.find((option) => !option.only) ??
    named[0]
  )?.type
}

const ints = fc.integer({ min: 1, max: 12 })
const byType: Record<string, fc.Arbitrary<unknown> | undefined> = {
  Child: shown,
  string: words,
  "string | number | Date": words,
  IconName: fc.constantFrom("plus", "check", "x-mark"),
  Attributes: fc.constantFrom({ data: { probe: "1" } }, {}, { class: "extra" }),
  "string | number": fc.oneof(words, ints),
  "boolean | string": fc.oneof(fc.boolean(), words),
  number: ints,
  "string | null": fc.oneof(words, fc.constant(null)),
  "Record<string, string>": fc.constant({ Sample: "#336699" }),
  "readonly string[]": fc.array(words, { minLength: 1, maxLength: 3 }),
  boolean: fc.boolean(),
  "readonly [Child, string] | null": fc.oneof(fc.tuple(shown, paths), fc.constant(null)),
  "readonly [number, number]": fc.constant([2, 3]),
  "string | number | null": fc.oneof(words, ints, fc.constant(null)),
  "readonly unknown[]": fc.array(words, { minLength: 1, maxLength: 3 }),
  "readonly unknown[] | Record<string, unknown>": fc.array(words, { minLength: 1, maxLength: 3 }),
  "string | number | readonly (string | number)[]": words,
  unknown: fc.constant(undefined),
  "{ title?: string; text?: string; url?: string }": fc.constant({ title: "Sample", url: "/path" }),
}

function valueArb(option: OptionSpec, type?: string): fc.Arbitrary<unknown> {
  if (option.flag) return fc.boolean()
  const own = option.values
  let arb: fc.Arbitrary<unknown>
  if (own) {
    arb = fc.oneof(
      ...own.map((value): fc.Arbitrary<unknown> => {
        if (value && typeof value === "object" && !Array.isArray(value)) {
          if ("range" in value) return fc.integer({ min: value.range[0], max: value.range[1] })
          if ("type" in value)
            return value.type === "string" ? words : fc.integer({ min: 0, max: 12 })
          return fc.constant({})
        }
        return fc.constant(value)
      }),
    )
  } else if (/^(as|tag)$/.test(option.name)) {
    arb = tags
  } else if (option.name === "method") {
    arb = fc.constantFrom("post", "patch", "put", "delete")
  } else {
    arb = (type ? byType[type] : undefined) ?? words
  }
  return option.allowNil ? fc.oneof(arb, fc.constant(null)) : arb
}

type Argument = { name: string; type?: string; required?: true; only?: string[] }
/** What spec/components says of the helper's arguments (those that apply to it). */
function argumentsOf(component: string, helper: string) {
  const { arguments: list = [] } = Bun.YAML.parse(
    readFileSync(join(root, "spec/components", `${component}.yml`), "utf8"),
  ) as { arguments?: Argument[] }
  return list.filter((argument) => !argument.only || argument.only.includes(snake(helper)))
}

/** What a helper needs that is no option of its spec: form_with's url, a picker's catalog (which Ruby derives from its routes). */
const FIXED: Record<string, Record<string, unknown>> = {
  LcFormWith: { url: "/signups" },
  LcEmojiPicker: { catalog_url: "/emoji/catalog.json" },
}

/** Options a mutation leaves as the hand-written case has them, since without them the rest means something else (a combobox\'s list value is for multiple). */
const KEPT: Record<string, Record<string, true>> = { LcCombobox: { multiple: true } }

/** A call of a helper that gives its required options and arguments and a random subset of the rest. */
function callArb(component: string, helper: string): fc.Arbitrary<Omit<Case, "name">> {
  const taker = specs[component]?.takers[helper]
  if (!taker) throw new Error(`No ${helper} in ${component}`)
  const options = taker.options
  const given = fc.tuple(
    ...options.map((option) =>
      option.required
        ? valueArb(option, typeOf(component, helper, option.name)).map(
            (value) => [option, value] as const,
          )
        : fc
            .option(valueArb(option, typeOf(component, helper, option.name)), {
              nil: undefined,
              freq: 3,
            })
            .map((value) => [option, value] as const),
    ),
  )
  const declared = argumentsOf(component, helper)
  const block = declared.find((argument) => argument.name === "block")
  const hasChildren = taker.arguments.includes("children")
  // TypeScript's children are Ruby's block where spec/components has a content argument and it comes last (button_link_to(content, url) has it first),
  // else a positional argument of Ruby's (an alert's message, a code block's source).
  const asArgument =
    hasChildren &&
    (taker.arguments.at(-1) !== "children" ||
      !declared.some((argument) => argument.name === "content"))
  const positional = asArgument
    ? taker.arguments
    : taker.arguments.filter((name) => name !== "children")
  const content = asArgument
    ? fc.constant(undefined)
    : hasChildren || block?.required
      ? shown
      : fc.option(shown, { nil: undefined })
  const argument = (name: string) => {
    const type = declared.find(
      (argument) => argument.name === (name === "children" ? "content" : name),
    )?.type
    return (
      (type ? byType[type] : undefined) ??
      (SHOWN.has(name) ? shown : /url|href|path/i.test(name) ? paths : words)
    )
  }
  return fc
    .tuple(
      given,
      fc.tuple(...positional.map(argument)),
      content,
      fc.option(fc.constant("extra"), { nil: undefined }),
    )
    .map(([props, all, text, klass]) => {
      const fits =
        text !== undefined && taker.withBlock
          ? taker.withBlock.filter((name) => name !== "children").length
          : all.length
      const args = all.slice(0, fits)
      return {
        ...(helper === specs[component]?.helpers[0] ? {} : { helper: snake(helper) }),
        ...(args.length ? { args } : {}),
        props: {
          ...FIXED[helper],
          ...Object.fromEntries(
            props
              .filter(([, value]) => value !== undefined)
              .map(([option, value]) => [snake(option.name), value]),
          ),
          ...(klass ? { class: klass } : {}),
        },
        ...(text !== undefined && (hasChildren || block) ? { content: text } : {}),
      }
    })
}

/** A hand-written case with one option changed, so parts and content stay and the options around them vary. */
const baseOf = new WeakMap<object, Omit<Case, "name">>()
function mutationArb(component: string, kases: Case[]): fc.Arbitrary<Omit<Case, "name">> {
  return fc.constantFrom(...kases).chain((kase) => {
    const taker = specs[component]?.takers[helperOf(component, kase) as string]
    const fixed = {
      ...FIXED[helperOf(component, kase) as string],
      ...KEPT[helperOf(component, kase) as string],
    }
    const choices = (taker?.options ?? []).filter(
      (option) => !option.required && !(snake(option.name) in fixed),
    )
    if (choices.length === 0) return fc.constant(kase)
    return fc.constantFrom(...choices).chain((option) =>
      fc
        .option(
          valueArb(option, typeOf(component, helperOf(component, kase) as string, option.name)),
          { nil: undefined },
        )
        .map((value) => {
          const props = { ...kase.props }
          if (value === undefined) delete props[snake(option.name)]
          else props[snake(option.name)] = value
          const mutated = { ...kase, props }
          baseOf.set(mutated, kase)
          return mutated
        }),
    )
  })
}

// --- What Ruby's output must hold.
const declared = (kind: keyof typeof kit.contract) =>
  new Set<string>(kit.contract[kind] as string[])
// Slots a helper writes as hooks that no rule styles, so the contract (the names the stylesheet uses) leaves them out.
const slots = new Set([
  ...declared("slots"),
  "icon",
  "checkbox",
  "radio",
  "switch",
  "choice-group-legend",
  "fieldset-legend",
  "rating-legend",
  "form-steps-step-legend",
])
const classes = new Set([...declared("classes"), ...declared("utilities"), ...declared("variants")])
// Written as data for a controller to read, which no rule styles.
const attributes = new Set([
  ...declared("attributes"),
  "data-lc-reorder-cancelled",
  "data-lc-reorder-dropped",
  "data-lc-reorder-moved",
  "data-lc-reorder-picked",
  "data-lc-selection-value-value",
])
const controllers = declared("controllers")

const modified = new Set([...classes].map((name) => name.split("--")[0] as string))
const values = new Set(
  Object.values(specs).flatMap((spec) =>
    Object.values(spec.takers).flatMap((taker) =>
      taker.options.flatMap((option) =>
        (option.values ?? []).filter((value) => typeof value === "string"),
      ),
    ),
  ) as string[],
)

export function invariants(html: string, kase: unknown = {}): string[] {
  const given = JSON.stringify(kase)
  const problems: string[] = []
  const ids = new Set([...html.matchAll(/ id="([^"]*)"/g)].map((match) => match[1] as string))
  for (const [, slot] of html.matchAll(/ data-slot="([^"]*)"/g))
    if (!slots.has(slot as string)) problems.push(`undeclared slot ${slot}`)
  for (const [tag] of html.matchAll(/<[a-z0-9-]+ [^>]*>/g)) {
    const slot = tag.match(/ data-slot="([^"]*)"/)?.[1]
    for (const name of (tag.match(/ class="([^"]*)"/)?.[1] ?? "").split(/\s+/)) {
      if (!name.startsWith("lc-") || classes.has(name)) continue
      // The slot's own class, and a modifier for an option's value (--md, --default), which no rule styles, are not declared.
      if (name === `lc-${slot}` || modified.has(name) || values.has(name.split("--")[1] ?? ""))
        continue
      problems.push(`undeclared class ${name}`)
    }
  }
  for (const [, name] of html.matchAll(/ (data-lc-[a-z0-9-]+)=/g))
    if (!attributes.has(name as string)) problems.push(`undeclared attribute ${name}`)
  for (const [, list] of html.matchAll(/ data-controller="([^"]*)"/g))
    for (const name of (list as string).split(/\s+/))
      if (name.startsWith("lc-") && !controllers.has(name))
        problems.push(`undeclared controller ${name}`)
  for (const [, , list] of html.matchAll(/ (aria-controls|aria-labelledby)="([^"]*)"/g))
    for (const id of (list as string).split(/\s+/))
      if (id && !ids.has(id) && !given.includes(id))
        problems.push(`no element has the id ${id} that an aria attribute names`)
  return problems
}

/** What the call does in both renderers, or what differs. */
async function difference(component: string, kase: Omit<Case, "name">): Promise<string | null> {
  const reference = await ruby(component, kase)
  let output: string | Error
  try {
    output = renderCase(component, kase)
  } catch (error) {
    output = error as Error
  }
  if (reference.error !== undefined) {
    return output instanceof Error
      ? null
      : `Ruby refuses: ${reference.error}\nTSX renders:\n${output}`
  }
  if (output instanceof Error)
    return `TSX refuses: ${output.message}\nRuby renders:\n${reference.html}`
  if (shared(output, "typescript") !== shared(reference.html as string, "rails"))
    return `Ruby writes:\n${reference.html}\nTSX writes:\n${output}`
  // A hand-written case may break an invariant by itself (a trigger of the app's own, with no id): only what a mutation adds counts.
  const base = baseOf.get(kase)
  const already = base ? invariants(((await ruby(component, base)).html as string) ?? "", base) : []
  const broken = invariants(reference.html as string, kase).filter(
    (problem) => !already.includes(problem),
  )
  return broken.length ? `Invariants: ${[...new Set(broken)].join("; ")}\n${reference.html}` : null
}

const files = caseFiles()
for (const { component, cases } of files) {
  const spec = specs[component]
  if (!spec) continue
  describe(`fuzz ${component}`, () => {
    for (const helper of spec.helpers) {
      if (!spec.takers[helper]) continue
      const own = cases.filter(
        (kase) => renders(component, kase) && helperOf(component, kase) === helper,
      )
      const arb = own.length
        ? fc.oneof(callArb(component, helper), mutationArb(component, own))
        : callArb(component, helper)
      test(`${helper}, seed ${seed}`, async () => {
        let found = ""
        await fc
          .assert(
            fc.asyncProperty(arb, async (kase) => {
              const problem = await difference(component, kase)
              if (problem)
                found = `component: ${component}\ncases:\n${Bun.YAML.stringify([{ name: "fuzz-found", ...kase }], null, 2)}\n${problem}`
              return problem === null
            }),
            { seed, numRuns: runs, endOnFailure: false },
          )
          .catch((error: Error) => {
            throw new Error(
              `${error.message.split("\n")[0]}\nRerun: FUZZ_SEED=${seed} bun test packages/ui/jsx/fuzz.test.ts\n${found}`,
            )
          })
      }, 60_000)
    }
  })
}
