// Every pair of spec/cases/normalize.yml through normalize: Ruby's Cases.normalize runs the same ones.
import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { normalize } from "./normalize.ts"

const { pairs } = Bun.YAML.parse(
  readFileSync(join(import.meta.dir, "../../../spec/cases/normalize.yml"), "utf8"),
) as { pairs: { name: string; input: string; output: string }[] }

for (const pair of pairs)
  test(`the normalizer ${pair.name}`, () => {
    expect(normalize(pair.input)).toBe(pair.output)
  })
