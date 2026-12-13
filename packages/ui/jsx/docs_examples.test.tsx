// The docs' TSX tab against the docs' ERB: each example that has a TSX spelling (test/dummy/app/models/docs_tsx.rb
// writes it from the ERB) is compiled as an app would, rendered through the components and held to the HTML the
// ERB writes. Needs Ruby (bin/docs-examples); without it the file is skipped.
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { shared } from "./hosts.ts"
import { connectHost, normalize, resetHost } from "./index.ts"

const root = join(import.meta.dir, "../../..")
const scratch = join(import.meta.dir, ".docs-examples")

type Example = { id: string; tsx: string; html?: string; writes?: string[]; divergent?: string }

const run = Bun.which("bundle")
  ? Bun.spawnSync([join(root, "bin/docs-examples")], { cwd: root, stderr: "inherit" })
  : undefined

describe.skipIf(run?.exitCode !== 0)("the docs' TSX examples", () => {
  // What the docs app supplies to its renders: where the engine serves the emoji catalog.
  const emojiNames = Bun.YAML.parse(
    readFileSync(join(root, "config/emoji_search_names.yml"), "utf8"),
  ) as Record<string, string>
  beforeAll(() =>
    connectHost(() => ({
      catalogPath: "/emoji-catalog.html",
      emojiName: (emoji) => emojiNames[emoji] ?? emoji,
    })),
  )
  afterAll(resetHost)
  const examples: Example[] = run ? JSON.parse(run.stdout.toString()) : []
  rmSync(scratch, { recursive: true, force: true })
  mkdirSync(scratch)

  test("some examples have a TSX spelling", () => expect(examples.length).toBeGreaterThan(100))

  for (const [index, example] of examples.entries()) {
    test(example.id, async () => {
      const names = [
        ...new Set(
          example.tsx
            .match(/<Lc\w+|\b(?:lc[A-Z]\w*|raw)(?=\()/g)
            ?.map((tag) => tag.replace("<", "")),
        ),
      ].sort()
      const file = join(scratch, `${index}.tsx`)
      // The declarations an example opens with (const photos = [...]) come before its markup, which starts at a
      // line that begins with an element or an expression.
      const lines = example.tsx.split("\n")
      const start = lines.findIndex((line) => /^[<{]/.test(line))
      const prelude = lines.slice(0, start).join("\n")
      // {/* locale: ja */} marks where a block takes the ja locale, which a host sets with connectLocale.
      const markup = lines
        .slice(start)
        .join("\n")
        .replace(/\{\/\* locale: (\w+) \*\/\}/g, '{setLocale("$1")}')
      writeFileSync(
        file,
        `/** @jsx h */\n/** @jsxFrag Fragment */\n/** @jsxRuntime classic */\nimport { Fragment, h, ${names.join(", ")} } from "../index.ts"\nimport { connectLocale } from "../translate.ts"\nlet locale = "en"\nconnectLocale(() => locale)\nconst setLocale = (name: string) => { locale = name; return "" }\nexport default () => {\n${prelude}\nreturn (\n<>\n${markup}\n</>\n)\n}\n`,
      )
      const render = async () =>
        normalize(((await import(file)).default() as { value: string }).value)
      if (example.writes) {
        const html = await render()
        for (const written of example.writes) expect(html).toContain(written)
        return
      }
      // An example the docs list as divergent must still differ, so the list shrinks as the core catches up.
      if (example.divergent) expect(await render().catch(() => undefined)).not.toBe(example.html)
      else
        expect(shared(await render(), "typescript")).toBe(shared(example.html as string, "rails"))
    })
  }
})
