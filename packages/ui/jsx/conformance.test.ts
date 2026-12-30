// The one conformance runner of the TypeScript renderer: each case of spec/cases is rendered through its component
// and compared with the HTML Ruby wrote for it (spec/cases/expected).
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import {
  call,
  camel,
  caseFiles,
  casesDirectory,
  components,
  connectCaseHost,
  pascal,
  renderCase,
  renders,
} from "./cases.ts"
import { specs } from "./generated/specs.ts"
import { resetHost } from "./host.ts"
import { shared } from "./hosts.ts"
import type { Html } from "./jsx.ts"

beforeAll(connectCaseHost)
afterAll(resetHost)

for (const { component, cases: list } of caseFiles()) {
  describe(component, () => {
    for (const kase of list) {
      const run = () => {
        const expected = readFileSync(
          join(casesDirectory, "expected", `${component}.${kase.name}.html`),
          "utf8",
        )
        // A frame is Turbo's element in Ruby and htmx's in TypeScript: what they share is compared (hosts.ts).
        expect(shared(renderCase(component, kase), "typescript")).toBe(shared(expected, "rails"))
      }
      // No skips: a case this renderer can't render fails, unless the component's spec says renderers: [rails].
      if (renders(component, kase)) test(kase.name, run)
      else
        test(kase.name, () => {
          throw new Error(
            `${component} ${kase.name}: no TypeScript component renders it; add one, or declare renderers: [rails] in spec/components/${component}.yml`,
          )
        })
    }
  })
}

type Refusal = { helper: string; args?: unknown[]; props: Record<string, unknown> } & (
  | { invalid: string }
  | { tsx: string }
)

function invalidOption(owner: string, helper: string, key: string, value: unknown) {
  const prop = camel(key)
  const option = specs[owner]?.takers[helper]?.options.find(({ name }) => name === prop)
  // TSX leaves the list empty for flags. Ruby spells out false and true.
  const values = option?.flag ? [] : option?.values
  if (!values) throw new Error(`No declared values for ${helper}.${prop}`)
  const list = values.map((item) =>
    item && typeof item === "object" && "type" in item ? item.type : JSON.stringify(item),
  )
  return `Invalid ${prop}: ${JSON.stringify(value)} for ${helper}. Expected one of: ${list.join(", ")}`
}

describe("errors", () => {
  const rows = Bun.YAML.parse(
    readFileSync(join(import.meta.dir, "../../../spec/errors.yml"), "utf8"),
  ) as Refusal[]
  for (const row of rows) {
    const name = pascal(row.helper)
    const owner = Object.keys(specs).find((component) => specs[component]?.takers[name]) as string
    const message =
      "tsx" in row ? row.tsx : invalidOption(owner, name, row.invalid, row.props[row.invalid])
    test(`${row.helper} ${JSON.stringify([row.args ?? [], row.props])} says ${message}`, () => {
      expect(() =>
        (components[name] as (props: unknown) => Html)(call(owner, name, row, name)),
      ).toThrow(new Error(message))
    })
  }
})
