// checkViews, each rule on a fixture of a mistake an app made (test/view_check_test.rb's, in TSX), one that
// fails and one that passes.
import { afterAll, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { allowKey } from "./finding.ts"
import { contract, phoneWidth, themeTokens } from "./kit.ts"
import {
  type CheckOptions,
  checkViews,
  type Finding,
  failures,
  format,
  RULES,
  type Rule,
  warnings,
} from "./view_check.ts"

const roots: string[] = []
afterAll(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

function app(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), "lc-check-"))
  roots.push(root)
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  return root
}
const run = (files: Record<string, string>, options: Partial<CheckOptions> = {}): Finding[] =>
  checkViews({ root: app(files), ...options })
const lines = (found: Finding[], rule: Rule) =>
  found.filter((each) => each.rule === rule).map((each) => each.line)
const where = (found: Finding[], rule: Rule) =>
  found.filter((each) => each.rule === rule).map((each) => [each.path, each.line])
const one = (path: string, source: string, options: Partial<CheckOptions> = {}) =>
  run({ [path]: source }, options)

describe("the kit's rules", () => {
  test("a kit class by hand on an element a component renders, and not on one none renders", () => {
    const found = run({
      "app/views/radical.tsx": `export const a = (
  <>
    <div class="lc-card lc-card--padding-none p-5">{children}</div>
    <label class="lc-button lc-button--secondary"><input type="file" class="sr-only" aria-label="Photo" /></label>
    <button type="button" class="lc-picker-option">EUR</button>
    <LcCard class="lc-card--padding-none" />
    <input type="submit" class="lc-button lc-button--primary" />
  </>
)
`,
      "app/assets/row.js": `this.element.classList.add("lc-button")\n`,
    })

    expect(where(found, "kit_class")).toEqual([
      ["app/assets/row.js", 1],
      ["app/views/radical.tsx", 3],
      ["app/views/radical.tsx", 6],
    ])
    expect(found.find((each) => each.line === 3)?.message).toMatch(
      /`lc-card lc-card--padding-none` by hand: the classes of <LcCard>; render the element with the component/,
    )
    expect(found.find((each) => each.line === 6)?.message).toMatch(
      /`lc-card--padding-none` is the kit's own class on <LcCard>; (?:pass padding="none"|ask the kit for an option)/,
    )
  })

  test("an arbitrary variant into a kit component's parts, in markup and on a component's class, and a kit slot restyled in CSS", () => {
    const found = run({
      "app/views/search_bar.tsx": `export const a = (
  <>
    <LcSearch label="Area" src="/s" class="min-h-control-md w-full bg-transparent [&>svg]:hidden" />
    <div class="flex [&_.lc-avatar]:size-6 [&_p]:text-sm"></div>
  </>
)
`,
      "app/assets/app.css": `.lc-app-header > [data-slot="app-header-bar"] {
  transition: padding 500ms;
}
.lc-button { --lc-button-bg: var(--brand); }
[data-slot="map-pin"] { animation: drop 1s; }
.lc-panel:popover-open { --_lc-panel-from: translateY(-4px); }
`,
    })

    expect(where(found, "restyle")).toEqual([
      ["app/assets/app.css", 1],
      ["app/views/search_bar.tsx", 3],
      ["app/views/search_bar.tsx", 4],
    ])
    expect(found.find((each) => each.rule === "restyle" && each.line === 3)?.message).toMatch(
      /`\[&>svg\]:hidden` reaches into a kit component's parts \(<LcSearch>\)/,
    )
    expect(
      found.find((each) => each.rule === "restyle" && each.path.endsWith("css"))?.message,
    ).toMatch(/sets transition on a kit component or its parts; set its --lc-\* variables/)
    expect(lines(found, "private_variable")).toEqual([6])
  })

  test("names the contract doesn't publish, and the private --_lc-*", () => {
    const found = run({
      "app/views/form.tsx": `export const a = <div role="img" aria-label="Pin" class="size-7 rounded-full shadow-(--lc-shadow-md)"></div>\n`,
      "app/assets/app.css": ".lc-panel { --_lc-panel-from: scale(0.94); }\n",
    })
    expect(found.map((each) => [each.rule, each.line]).sort()).toEqual([
      ["private_variable", 1],
      ["unpublished", 1],
    ])
    expect(found.find((each) => each.rule === "unpublished")?.message).toMatch(
      /`--lc-shadow-md` is not in the kit's contract/,
    )
    expect(
      one("app/views/own.tsx", `export const a = <div class="lc-mine" />\n`, { own: ["lc-mine"] }),
    ).toEqual([])
    expect(
      lines(one("app/views/own.tsx", `export const a = <div class="lc-mine" />\n`), "unpublished"),
    ).toEqual([1])
  })

  test("the kit's controllers wired by hand", () => {
    const found = run({
      "app/views/feedback.tsx": `export const a = (
  <>
    <div data-controller="lc-dialog">
      <button type="button" data-action="lc-dialog#open">Feedback</button>
      <button type="button" data-action="click->lc-dialog#close">Close</button>
    </div>
    <div data={{ controller: "lc-sheet" }} />
    <div data-controller="lc-nonesuch"></div>
  </>
)
`,
      "app/assets/sheet.js": `element.setAttribute("data-controller", "lc-menu")\n`,
      "app/views/member.tsx": `export const a = <div data-lc-popover data-lc-popover-row></div>\n`,
      "app/views/old_member.tsx": `export const a = <div data-lc-popover data-action="click->lc-popover#toggleFromRow"></div>\n`,
      "app/views/rest.tsx": `export const a = <button type="button" data-action="lc-snap-sheet#settle" data-lc-snap-sheet-snap-param="full">Full</button>\n`,
    })

    expect(where(found, "hand_wired")).toEqual([
      ["app/assets/sheet.js", 1],
      ["app/views/feedback.tsx", 3],
      ["app/views/feedback.tsx", 4],
      ["app/views/feedback.tsx", 5],
      ["app/views/feedback.tsx", 7],
      ["app/views/old_member.tsx", 1],
    ])
    const messages = found.filter((each) => each.rule === "hand_wired").map((each) => each.message)
    expect(messages[0]).toMatch(
      /data-controller="lc-menu" wires the kit's controller by hand; mark the element data-lc-menu.*panelFor/,
    )
    expect(messages[1]).toMatch(
      /data-controller="lc-dialog" wires the kit's controller by hand; render <LcDialog>.*data-lc-dialog-open/,
    )
    expect(messages[2]).toMatch(/`lc-dialog#open`.*data-lc-dialog-open="<id>"/)
  })

  test('a popover that is a FloatingPanel\'s panel (data-slot="panel") passes; any other popover is a hand-built widget', () => {
    const found = one(
      "app/views/calculator.tsx",
      `export const a = (
  <>
    <div popover data-slot="panel"></div>
    <div popover="manual"></div>
  </>
)
`,
    )
    expect(lines(found, "hand_built_widget")).toEqual([4])
  })

  test("hide with the hidden attribute, except at a breakpoint", () => {
    const found = run({
      "app/views/feedback.tsx": `export const a = (
  <>
    <LcIconButton label="Feedback" icon="chat-bubble-left" class="hidden" />
    <LcIconButton label="Feedback" icon="chat-bubble-left" class="hidden sm:inline-flex" />
    <LcIconButton label="Feedback" icon="chat-bubble-left" hidden />
  </>
)
`,
      "app/assets/panel.js": `this.panelTarget.classList.toggle("hidden", !open)\n`,
    })
    expect(where(found, "hidden_class")).toEqual([
      ["app/assets/panel.js", 1],
      ["app/views/feedback.tsx", 3],
    ])
  })

  test("behaviour the kit has, built again, warns and never fails", () => {
    const found = run({
      "app/assets/receipt.js": `if (navigator.share) await navigator.share({ files })
this.observer = new IntersectionObserver(() => {})
localStorage.setItem("theme", "dark")
dialog.showModal()
`,
      "app/assets/registered.js": `import { registerDialog } from "@lostcoords/ui/helpers/dialog"\nregisterDialog(dialog); dialog.showModal()\n`,
      "app/views/create.tsx": `const spinner = "lc-pending:after:animate-spin"
export const a = (
  <>
    <LcButton type="submit" class={spinner}>Create</LcButton>
    <progress value="3" max="10"></progress>
  </>
)
`,
    })
    expect(where(found, "rebuilt")).toEqual([
      ["app/assets/receipt.js", 1],
      ["app/assets/receipt.js", 2],
      ["app/assets/receipt.js", 3],
      ["app/assets/receipt.js", 4],
      ["app/views/create.tsx", 1],
      ["app/views/create.tsx", 5],
    ])
    expect(found.every((each) => each.warning)).toBe(true)
    expect(failures(found)).toEqual([])
    expect(warnings(found)).toHaveLength(6)
    expect(
      found.find((each) => each.message.startsWith("an IntersectionObserver"))?.message,
    ).toContain("data-lc-in-view-watch")
  })

  test("a Stimulus target or action in the data of a control whose data lands on its wrapper names inputAttributes", () => {
    const found = one(
      "app/views/form.tsx",
      `export const a = (
  <>
    <LcSelect name="unit" data-repeat-picker-target="unit" aria-label="Unit" />
    <LcSelect name="q" data={{ lc_currency_picker_target: "search", action: "input->currency-picker#filter" }} aria-label="Search" />
    <LcInput name="amount" icon="banknotes" data-form-target="amount" aria-label="Amount" />
    <LcCheckbox label="Include" name="split[include]" data-action="change->split#toggle" />
    <LcSwitch label="Select all" data-bulk-selection-target="all" />
    <LcSelect name="ok" inputAttributes={{ data: { repeat_picker_target: "unit" } }} aria-label="Ok" />
    <LcSelect name="plain" aria-label="Plain" />
    <LcInput name="plain" data-form-target="plain" aria-label="Plain" />
    <LcCheckbox label="Mine" data-controller="toggle" data-action="change->toggle#flip" data-slot="mine" />
    <LcButton data-form-target="go" data-action="form#go">Go</LcButton>
  </>
)
`,
    )
    expect(lines(found, "wrapped_data")).toEqual([3, 4, 4, 5, 6, 7])
    expect(found.filter((each) => each.rule === "wrapped_data").map((each) => each.token)).toEqual([
      "repeat_picker_target",
      "lc_currency_picker_target",
      "action",
      "form_target",
      "action",
      "bulk_selection_target",
    ])
    expect(found.find((each) => each.rule === "wrapped_data")?.message).toMatch(
      /lands on its <span>, not on the control.*inputAttributes=\{\{ data: \{ repeat_picker_target: … \} \}\}/,
    )
  })

  test("a finding about a field, a tabindex or an image takes its name, value or src as its token", () => {
    const files = {
      "app/views/a.tsx": `export const a = (
  <>
    <input name="nick" type="text" />
    <input name="city" type="text" />
    <div tabindex="3"></div>
    <img src="/a.png" />
  </>
)
`,
    }
    const found = run(files, { rules: ["unlabelled", "tabindex", "img_alt", "img_size"] })
    expect(found.map((each) => each.token)).toEqual(["nick", "city", "3", "/a.png", "/a.png"])
    expect(
      run(files, {
        allow: { "views:app/views/a.tsx:unlabelled:nick": "a, b, c" },
        rules: ["unlabelled"],
      }).map((each) => each.token),
    ).toEqual(["city"])
  })

  test("a script that reads the phone breakpoint or reduced motion itself, and one that looks up a removed controller", () => {
    const found = run({
      "app/assets/hero.js": `const phone = window.matchMedia("(width < 40rem)").matches
if (window.innerWidth < ${phoneWidth}) this.compact()
if (width <= ${phoneWidth + 1}) this.compact()
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
if (window.innerWidth < ${phoneWidth + 384}) this.wide()
// window.innerWidth < ${phoneWidth}
window.matchMedia("(pointer: coarse)")
import { isSheetViewport, prefersReducedMotion } from "@lostcoords/ui/helpers/viewport"
`,
      "app/assets/panel.js": `const menu = this.application.getControllerForElementAndIdentifier(this.element.closest("[data-x]"), "lc-menu")
this.application.getControllerForElementAndIdentifier(this.element, "lc-avatar-upload")
this.application.getControllerForElementAndIdentifier(this.element, "own-thing")
`,
    })
    expect(lines(found, "own_viewport")).toEqual([1, 2, 3, 4])
    expect(found.filter((each) => each.rule === "own_viewport").map((each) => each.token)).toEqual([
      "width",
      "width",
      "width",
      "prefers-reduced-motion",
    ])
    expect(found[0]?.message).toMatch(
      /`matchMedia\("\(width < 40rem\)"\)` reads the viewport breakpoint in the script; import \{ atLeast, isAtLeast, isSheetViewport, PHONE_QUERY, prefersReducedMotion \}/,
    )
    expect(where(found, "hand_wired")).toEqual([["app/assets/panel.js", 1]])
    expect(found.find((each) => each.rule === "hand_wired")?.message).toMatch(/panelFor/)
  })

  test("a variable on :root set to the value the kit sets it to once is restated", () => {
    const same = [...themeTokens].find(
      ([, values]) => values.size === 1 && ![...values][0]?.includes("var("),
    )
    const darkens = [...themeTokens].find(([, values]) => values.size > 1)
    if (!same || !darkens)
      throw new Error("the theme has a variable of one value and one that changes in dark mode")
    const [sameName, sameValue] = [same[0], [...same[1]][0]]
    const [darkName, darkValue] = [darkens[0], [...darkens[1]][0]]
    const found = one(
      "app/assets/tokens.css",
      `:root {
  ${sameName}: ${sameValue};
  ${darkName}: ${darkValue};
  --own-width: 40rem;
  --lc-breakpoint-nothing: 1px;
}
.card { ${sameName}: ${sameValue}; }
html[data-theme="dark"] { ${sameName}: ${sameValue}; }
@theme { ${sameName}: ${sameValue}; ${darkName}: ${darkValue}; --color-brand: #123456; }
`,
    )
    const restated = found.filter((each) => each.rule === "restated_token")
    expect(restated.map((each) => each.line)).toEqual([2, 9])
    expect(restated.map((each) => each.token)).toEqual([sameName, sameName])
    expect(restated[0]?.message).toMatch(/is the kit's own value; delete it/)
  })

  test("a row marked for motion through a morph has an id", () => {
    const found = run({
      "app/views/day.tsx": `export const a = (
  <>
    <li data-motion="added">Mon</li>
    <li id={\`day-\${day.id}\`} data-motion="added">Tue</li>
    <li data-motion="saved">Wed</li>
    <li {...attributes} data-motion="added">Thu</li>
    <html data-motion="reduced"></html>
  </>
)
`,
      "app/views/layout.tsx": `export const a = <html data-motion="none"><body data-motion="x"></body></html>\n`,
    })
    const morph = found.filter((each) => each.rule === "morph_without_id")
    expect(morph.map((each) => [each.rule, each.line])).toEqual([
      ["morph_without_id", 3],
      ["morph_without_id", 5],
    ])
    expect(morph.map((each) => each.token)).toEqual(["data-motion", "data-motion"])
    expect(
      one(
        "app/views/day.tsx",
        `export const a = <><li data-lc-motion="added">Mon</li><li id="x" data-lc-motion="saved">Tue</li></>\n`,
      ).map((each) => each.token),
    ).toEqual(["data-lc-motion"])
  })
})

describe("the web rules", () => {
  test("images need alt and dimensions, and the first one no lazy loading", () => {
    const found = one(
      "app/views/show.tsx",
      `export const a = (
  <>
    <img src="/a.png" />
    <img src="/a.png" alt="" width="40" height="40" />
    <img src="/b.png" class="w-48 sm:w-60" alt="Warikun" />
    <img src="/logo.svg" alt="" class="size-10" />
    <img src="/hero.avif" alt="" width="800" height="600" loading="lazy" fetchpriority="high" />
    <img src="/c.svg" alt="" class="block w-64 h-auto" />
  </>
)
`,
    )
    expect(lines(found, "img_alt")).toEqual([3])
    expect(lines(found, "img_size")).toEqual([3, 5, 8])
    expect(lines(found, "lazy_priority")).toEqual([7])
  })

  test("form controls need a label, a type and the autocomplete their data asks for", () => {
    const found = one(
      "app/views/form.tsx",
      `export const a = (
  <>
    <input type="text" name="q" />
    <label for="query">Query</label><input id="query" type="text" />
    <label>Name <input type="text" name="nickname_for_team" autocomplete="off" /></label>
    <input type="search" name="s" placeholder="Search" />
    <input name="note" aria-label="Note" />
    <input type="email" name="user[email]" aria-label="Email" />
    <LcField label="Email" id="email"><LcInput type="email" name="email" id="email" /></LcField>
    <LcListRow title="Public" as="label"><input type="checkbox" role="switch" /></LcListRow>
    <input type="text" id={id} inputmode="decimal" autocomplete="off" aria-label="Amount" />
    <input type="password" name="password" aria-label="Password" />
    <input type="hidden" name="token" />
    <input type="radio" name="import[source]" hidden />
    <select id="category" class="sr-only" tabindex="-1" aria-hidden="true"></select>
    <textarea name="body"></textarea>
    <LcInput name="q" placeholder="Search" />
  </>
)
`,
    )
    expect(lines(found, "unlabelled")).toEqual([3, 16])
    expect(lines(found, "placeholder_label")).toEqual([6, 17])
    expect(lines(found, "input_type")).toEqual([7])
    expect(lines(found, "autocomplete")).toEqual([8, 12])
    expect(found.find((each) => each.rule === "autocomplete")?.message).toMatch(
      /add autocomplete="email"/,
    )
  })

  test("an icon-only button or link needs a name", () => {
    const found = one(
      "app/views/demo.tsx",
      `export const a = (
  <>
    <LcButton icon="x-mark" variant="ghost" />
    <LcButton icon="x-mark" variant="ghost" aria-label="Done" />
    <LcIconButton icon="x-mark" />
    <LcIconButton label="Close" icon="x-mark" />
    <button type="button"><LcIcon name="x-mark" /></button>
    <button type="button" aria-label="Close"><LcIcon name="x-mark" /></button>
    <a href="/">
      <LcIcon name="home" />
    </a>
    <a href="/"><LcIcon name="home" /> Home</a>
    <a href="/"><svg viewBox="0 0 1 1"></svg><span class="sr-only">Home</span></a>
  </>
)
`,
    )
    expect(lines(found, "unnamed_icon")).toEqual([3, 5, 7, 9])
    expect(found.find((each) => each.rule === "unnamed_icon")?.message).toMatch(
      /use <LcIconButton>, which takes the name as its label/,
    )
  })

  test("the page's own rules: zoom, paste, tab order, transitions, unload and no-store", () => {
    const found = run({
      "app/views/layout.tsx": `export const a = (
  <>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
    <input type="password" name="password" autocomplete="current-password" aria-label="Password" onPaste={(event) => event.preventDefault()} />
    <div tabindex="3"></div><div tabindex="0"></div><div tabindex="-1"></div>
    <div class="transition-all hover:scale-105"></div>
    <div style={{ transition: "all 0.2s" }}></div>
  </>
)
`,
      "app/assets/app.css":
        ".card { transition: all 0.2s; }\n.row { transition: opacity 0.2s, transform 0.2s; }\n",
      "app/assets/beacon.js": `window.addEventListener("unload", () => send())\nwindow.addEventListener("pagehide", () => send())\n`,
      "app/menus.ts": `export const show = () => new Response("x", { headers: { "Cache-Control": "no-store" } })\n`,
      "app/api/tokens.ts": `export const show = () => new Response("x", { headers: { "Cache-Control": "no-store" } })\n`,
    })
    expect(
      found.filter((each) => each.path.endsWith("tsx")).map((each) => [each.rule, each.line]),
    ).toEqual([
      ["viewport_zoom", 3],
      ["paste_blocked", 4],
      ["tabindex", 5],
      ["transition_all", 6],
      ["transition_all", 7],
    ])
    expect(
      where(found, "transition_all").filter(([path]) => !String(path).endsWith("tsx")),
    ).toEqual([["app/assets/app.css", 1]])
    expect(where(found, "unload")).toEqual([["app/assets/beacon.js", 1]])
    expect(where(found, "no_store")).toEqual([["app/menus.ts", 1]])
  })
})

describe("allow, rules, exclude", () => {
  const files = {
    "app/views/a.tsx": `export const a = (\n  <>\n    <div tabindex="2"></div>\n    <img src="/a.png" alt="" width="1" height="1" loading="lazy" fetchpriority="high" />\n  </>\n)\n`,
  }

  test("retired presentation checks explain how to update rules and allowlists", () => {
    for (const id of ["hand_rolled_stack", "spacing_step", "look_class"]) {
      expect(() => run(files, { rules: [id as Rule] })).toThrow(`${id} was removed in 0.30.0`)
      expect(() => run(files, { allow: { [`views:app/views/*:${id}`]: "old exception" } })).toThrow(
        "remove it from rules and allow",
      )
    }
  })

  test("allow needs a reason, keeps what it names, and fails once nothing needs it", () => {
    expect(() => run(files, { allow: { "views:app/views/a.tsx:tabindex": " " } })).toThrow(/reason/)
    expect(
      run(files, {
        allow: {
          "views:app/views/*.tsx:tabindex": "a roving tab stop",
          "views:app/views/a.tsx:lazy_priority": "a test",
        },
      }),
    ).toEqual([])
    expect(
      run(files, {
        allow: new Map<string | RegExp, string>([
          [/fetchpriority/, "a test"],
          ["views:app/views/a.tsx:3:tabindex", "kept"],
        ]),
      }),
    ).toEqual([])
    const stale = run(files, {
      allow: {
        "views:app/views/a.tsx:3:tabindex": "kept",
        "views:app/views/a.tsx:4:tabindex": "gone",
        "views:app/views/a.tsx:lazy_priority": "a test",
      },
    })
    expect(stale.map((each) => each.rule)).toEqual(["stale_allow"])
    expect(stale[0]?.message).toMatch(
      /"views:app\/views\/a.tsx:4:tabindex" is allowed, but no finding needs it any more/,
    )
    expect(() => run(files, { allow: { "views:app/views/a.tsx:hand_wired_thing": "x" } })).toThrow(
      `the rules are ${Object.keys(RULES).join(", ")}`,
    )
    expect(() => run(files, { allow: { "views:app/views/a.tsx:3:tabindex:2": "x" } })).toThrow()
  })

  test("a key names its check, and a warning is acknowledged the same way", () => {
    expect(() => run(files, { allow: { "app/views/a.tsx:tabindex": "why" } })).toThrow(
      /"views:path:rule"/,
    )
    const share = { "app/js/a.js": "await navigator.share({ files })\n" }
    const [warning] = run(share)
    expect(allowKey(warning as Finding)).toBe("views:app/js/a.js:rebuilt:navigator.share")
    expect(run(share, { allow: { [allowKey(warning as Finding)]: "shares a PNG" } })).toEqual([])
  })

  test("a finding reads as Ruby's: path:line: rule: message", () => {
    const [found] = run(files, { rules: ["tabindex"] })
    expect(format(found as Finding)).toBe(
      `app/views/a.tsx:3: tabindex: tabindex="2" moves the element ahead of the page's order; use 0 (or -1), and order the markup instead`,
    )
    expect(run(files, { rules: ["lazy_priority"] }).map((each) => each.rule)).toEqual([
      "lazy_priority",
    ])
    expect(() => run(files, { rules: ["nothing" as Rule] })).toThrow(/Unknown rules: nothing/)
  })

  test("exclude leaves paths unread, and a test or a generated file is not read", () => {
    expect(run(files, { exclude: ["app/views/**/*"] })).toEqual([])
    expect(
      run({
        "app/views/a.test.tsx": files["app/views/a.tsx"],
        "app/views/gen.tsx": `// Code generated. DO NOT EDIT.\n${files["app/views/a.tsx"]}`,
      }),
    ).toEqual([])
  })

  test("relative globs share one source path for findings, exclusions and allow keys", () => {
    const include = ["./app/**/*.tsx", "app/**/*.tsx"]
    expect(where(run(files, { include }), "tabindex")).toEqual([["app/views/a.tsx", 3]])
    for (const glob of include) expect(run(files, { include, exclude: [glob] })).toEqual([])
    expect(
      run(files, {
        include,
        rules: ["tabindex"],
        allow: { "views:./app/views/a.tsx:tabindex": "a roving tab stop" },
      }),
    ).toEqual([])
  })

  test("the contract the names are judged by is the kit's", () => {
    expect(contract.controllers.has("lc-sheet")).toBe(true)
    expect(contract.classes.has("lc-button")).toBe(true)
  })
})

describe("lc-check source discovery", () => {
  const check = (root: string, ...args: string[]) =>
    Bun.spawnSync(["bun", join(import.meta.dir, "lc-check.ts"), ...args], { cwd: root })

  test("--include needs a path or glob", () => {
    const missing = check(app({}), "--include")
    expect(missing.exitCode).toBe(1)
    expect(missing.stderr.toString()).toContain("give --include a path or glob")
  })

  test.each(["**/*", "README.md", "page.jsx"])(
    "--include %s fails when only unsupported files match",
    (glob) => {
      const root = app({
        "README.md": "# Home",
        "page.jsx": 'export const page = <div tabindex="2" />',
      })
      const empty = check(root, "--include", glob)
      expect(empty.exitCode).toBe(1)
      expect(empty.stderr.toString()).toContain("no source files")
    },
  )

  test("a broad include checks supported files and skips code in documentation", () => {
    const root = app({
      "README.md": 'element.classList.toggle("is-open")',
      "page.tsx": "export const page = <main />",
    })
    expect(check(root, "--include", "**/*").exitCode).toBe(0)
  })

  test("a file outside app needs --include before lc-check can pass", () => {
    const root = app({ "page.tsx": 'export const page = <div tabindex="2" />' })
    const empty = check(root)
    expect(empty.exitCode).toBe(1)
    expect(empty.stderr.toString()).toContain("app/**/*")
    expect(empty.stderr.toString()).toContain("--include")

    const included = check(root, "--include", "page.tsx")
    expect(included.exitCode).toBe(1)
    expect(included.stdout.toString()).toContain("page.tsx:1: tabindex")
    writeFileSync(join(root, "page.tsx"), 'export const page = <div class="grid gap-3" />')
    expect(check(root, "--include=*.tsx").exitCode).toBe(0)
  })

  test("excluded, generated and test files do not count as checked sources", () => {
    const root = app({
      "lc-check.config.json": JSON.stringify({ exclude: ["app/draft.tsx"] }),
      "app/draft.tsx": "<incomplete",
      "app/schema.ts": "// DO NOT EDIT",
      "app/page.test.tsx": "export const test = true",
    })
    const empty = check(root, "--warnings=false")
    expect(empty.exitCode).toBe(1)
    expect(empty.stderr.toString()).toContain("--include")
    writeFileSync(join(root, "app/page.tsx"), "export const page = <main />")
    expect(check(root).exitCode).toBe(0)
  })
})

describe("the restyle rule and unpublished names", () => {
  test("an attribute-only subject under a kit part restyles it, and a sentence's lc- name is prose", () => {
    const css = one(
      "app/assets/tailwind/application.css",
      `.lc-app-header .lc-nav-list [aria-current="page"] { color: red; }\n.lc-app-header .own-thing { margin: 0; }\n`,
    )
    expect(lines(css, "restyle")).toEqual([1])
    const prose = one(
      "app/views/x.tsx",
      "export const a = <p>Run bunx lc-nonesuch-thing to check the views, or the lc-other-thing class.</p>\n",
    )
    expect(lines(prose, "unpublished")).toEqual([])
  })
})
