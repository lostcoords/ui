// Every merge of spec/attributes.yml through merge: Ruby's lc_attributes runs the same ones.
import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { type Attrs, merge } from "./attributes.ts"

const { merges } = Bun.YAML.parse(
  readFileSync(join(import.meta.dir, "../../../spec/attributes.yml"), "utf8"),
) as {
  merges: { name: string; defaults: Attrs; attributes: Attrs; required?: Attrs; result: Attrs }[]
}

for (const fixture of merges)
  test(`attributes merge: ${fixture.name}`, () => {
    expect(merge(fixture.defaults, fixture.attributes, fixture.required)).toEqual(fixture.result)
  })
