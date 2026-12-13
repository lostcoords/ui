// The docs' TSX tab against the docs' ERB: each example that has a TSX spelling (test/dummy/app/models/docs_tsx.rb
// writes it from the ERB) is compiled as an app would, rendered through the components and held to the HTML the
// ERB writes. Needs the tsf checkout beside this one (../../../tsf) and Ruby (bin/docs-examples); without them
// the file is skipped.
import { describe, expect, test } from "bun:test"
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { normalize } from "@lostcoords/ui/html"

const root = join(import.meta.dir, "../..")
const hasTsf = existsSync(join(root, "../tsf/src/jsx/runtime.ts"))
const scratch = join(import.meta.dir, ".docs-examples")

type Example = { id: string; tsx: string; html: string; divergent?: string }

describe.skipIf(!hasTsf)("the docs' TSX examples", async () => {
  const run = Bun.spawnSync([join(root, "bin/docs-examples")], { cwd: root, stderr: "inherit" })
  const examples: Example[] = JSON.parse(run.stdout.toString())
  rmSync(scratch, { recursive: true, force: true })
  mkdirSync(scratch)

  test("some examples have a TSX spelling", () => expect(examples.length).toBeGreaterThan(100))

  for (const [index, example] of examples.entries()) {
    test(example.id, async () => {
      const names = [...new Set(example.tsx.match(/<Lc\w+/g)?.map((tag) => tag.slice(1)))].sort()
      const file = join(scratch, `${index}.tsx`)
      writeFileSync(
        file,
        `/** @jsxImportSource tsf */\nimport { ${names.join(", ")} } from "../index.ts"\nexport default () => (\n<>\n${example.tsx}\n</>\n)\n`,
      )
      const render = async () => normalize(((await import(file)).default() as { value: string }).value)
      // An example the docs list as divergent must still differ, so the list shrinks as the core catches up.
      if (example.divergent) expect(await render().catch(() => undefined)).not.toBe(example.html)
      else expect(await render()).toBe(example.html)
    })
  }
})
