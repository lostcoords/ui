# Brand icons

Use the same name anywhere the kit accepts an icon. For example, use
`lc_badge "Codex", inline: true, icon: "brand-codex"` or
`<LcBadge inline icon="brand-codex">Codex</LcBadge>`. The label identifies the product.
A badge pairs the mark and label with a tint from the same colour family. Monochrome
marks stay neutral. Multicolour marks use one representative hue. An explicit tone
takes priority. Other components draw the same paths in their own text colour.
An app's own SVG under the same name wins.

[Badge colours](badge-colors.json) lists light and dark ink by icon name, with an optional
third colour for the light background. The inks are adjusted for contrast. A star is gold,
a thumbs-up is blue and a heart is red, independent of the label or its language.

Add `brand-` to a name below.

| Group | Names |
| --- | --- |
| Assistants and models | chatgpt, claude, deepseek, gemini, grok, grok-bot, microsoft-copilot, mistral, perplexity, qwen |
| Coding tools | amp, antigravity, claude-code, cline, codex, cursor, gemini-cli, github-copilot, kiro, opencode, pi, windsurf |
| AI platforms and protocols | anthropic, hugging-face, mcp, ollama, openai, openrouter, xai |
| Languages | c, cpp, csharp, clojure, crystal, dart, elixir, erlang, fsharp, gleam, go, haskell, java, javascript, julia, kotlin, lua, ocaml, php, python, r, ruby, rust, scala, swift, typescript, zig |
| Shells | bash, powershell |
| Web, markup and queries | css, graphql, html, markdown, webassembly |
| Frameworks and libraries | astro, django, htmx, laravel, nextjs, rails, react, svelte, tailwindcss |
| Development tools | bun, git, github, nodejs, npm, rubygems |
| Infrastructure | cloudflare, docker, postgresql, sqlite |

## Add your own mark

In Rails, put a trusted SVG in `app/assets/icons/brand-wariwari.svg`. In a TypeScript
app, register the same drawing once at startup. Use `currentColor` for its fill or stroke.

```tsx
import { LcBadge, registerIcons } from "@lostcoords/ui/jsx"
import mark from "./brand-wariwari.svg" with { type: "text" }

registerIcons({ "brand-wariwari": mark })
const badge = <LcBadge inline icon="brand-wariwari">Wariwari</LcBadge>
```

```erb
<%= lc_badge "Wariwari", inline: true, icon: "brand-wariwari" %>
```

Set the two public colour variables once in your app stylesheet. Scope the rule
to a page or use it across the site. This example uses the app's primary colour
and leaves an explicit tone in control.

```css
.lc-badge--default[data-badge-icon="brand-wariwari"] {
  --lc-badge-ink: var(--primary);
  --lc-badge-bg: color-mix(in srgb, var(--primary) 10%, var(--background));
}
```

## Sources and credits

The `source` field in [brands.json](brands.json) records the original URL or versioned package path
for every drawing. `bin/update-brands` verifies the downloads and extracts monochrome paths.
The kit removes titles and fixed sizes, uses the text colour, and adds space around the square
JavaScript and TypeScript marks. ChatGPT and OpenAI share the OpenAI mark.

- [Lobe Icons](https://github.com/lobehub/lobe-icons) supplies the AI icons, © 2023 LobeHub
  ([MIT](LICENSE-LobeHub)).
- [Simple Icons](https://github.com/simple-icons/simple-icons/tree/16.40.0)
  supplies most development icons ([CC0](LICENSE-SimpleIcons.md)). See its
  [disclaimer](https://github.com/simple-icons/simple-icons/blob/16.40.0/DISCLAIMER.md)
  and the artwork credits below.
- [Bun](https://bun.com/press-kit) supplies its small icon. The badge uses Ink and Cream.
- [Devicon](https://github.com/devicons/devicon/tree/v2.18.0) supplies the C#, Java and
  PowerShell paths, © 2015 konpa ([MIT](LICENSE-Devicon)).

| Artwork | Credit and licence for the mark |
| --- | --- |
| [Bash](https://github.com/odb/official-bash-logo) | ol' dirty bashnerds, [MIT](LICENSE-Bash) |
| [Gleam](https://gleam.run) | Gleam, [Apache 2.0](LICENSE-Apache-2.0) |
| [R](https://www.r-project.org/logo/) | The R Foundation, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [Zig](https://github.com/ziglang/logo) | Zig Software Foundation, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [Git](https://git-scm.com/community/logos) | Jason Long, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [JavaScript](https://github.com/voodootikigod/logo.js) | Christopher Williams, [MIT](LICENSE-JavaScript) |
| [PHP](https://www.php.net/download-logos.php) | Colin Viebrock, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [Ruby](https://www.ruby-lang.org/en/about/logo/) | © 2006 Yukihiro Matsumoto, [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) |
| [Rust](https://rustfoundation.org/policy/rust-trademark-policy/) | Rust Foundation, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Simple Icons lists its rendition under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

Marks belong to their respective owners. Check their brand guidelines for your use.
