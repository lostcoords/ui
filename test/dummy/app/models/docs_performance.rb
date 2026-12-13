# The examples on the performance guide: each pairs what costs a restyle or a layout with what to write.
module DocsPerformance
  KEYED = <<~CSS.strip.freeze
    /* Avoid: Chromium tries each of these on every element in every restyle. */
    .card > :is(h2, h3) { margin-block-end: 0; }
    .toolbar > * { flex: none; }
    [data-busy] * { cursor: progress; }

    /* Write: a plain list, or a class on the element you style. */
    .card > h2, .card > h3 { margin-block-end: 0; }
    .toolbar-item { flex: none; }
    [data-busy] .toolbar-item { cursor: progress; }
  CSS

  ROOT_HAS = <<~CSS.strip.freeze
    /* Avoid: checked again across the whole page when any dialog opens or closes. */
    body:has(dialog[open]) { overflow: hidden; }

    /* Write: an attribute the script that opens the dialog sets on <html>. */
    html[data-scroll-lock] { overflow: hidden; }
  CSS

  TAILWIND = <<~ERB.strip.freeze
    <%# Avoid: divide-y and space-y-2 have no key, and group-data-[open]: restyles every element in the group when it changes. %>
    <ul class="group divide-y space-y-2" data-open>
      <li class="group-data-[open]:block">…</li>
    </ul>

    <%# Write: gap, a border on each item, and in-data-[open]: on the element it styles. %>
    <ul class="grid gap-related" data-open>
      <li class="border-b in-data-[open]:block">…</li>
    </ul>
  ERB

  INHERITED = <<~CSS.strip.freeze
    /* A script sets --drag-offset on the sheet as it moves. Registered without inheritance, a change
       restyles the sheet alone, not every element inside it. */
    @property --drag-offset {
      syntax: "<length>";
      inherits: false;
      initial-value: 0px;
    }

    .sheet { translate: 0 var(--drag-offset); }
  CSS

  OFF_SCREEN = <<~CSS.strip.freeze
    /* The browser skips the style and layout of a card until it nears the screen. */
    .result-card {
      content-visibility: auto;
      contain-intrinsic-size: auto 12rem;
    }
  CSS

  ANIMATION = <<~CSS.strip.freeze
    /* Avoid: lays out the panel, and everything after it, in every frame. */
    .panel { transition: height 300ms, margin-top 300ms; }
    .panel { transition: all 300ms; }

    /* Write: opacity and transforms animate without layout. */
    .panel { transition: opacity 300ms, translate 300ms; }
  CSS

  READS_THEN_WRITES = <<~JS.strip.freeze
    // Avoid: each read after a write lays the page out again.
    panel.style.top = `${anchor.getBoundingClientRect().bottom}px`
    panel.style.left = `${anchor.getBoundingClientRect().left}px`
    panel.style.maxHeight = `${innerHeight - panel.getBoundingClientRect().top}px`

    // Write: read first, then write, and compute what you would measure again.
    const rect = anchor.getBoundingClientRect()
    panel.style.top = `${rect.bottom}px`
    panel.style.left = `${rect.left}px`
    panel.style.maxHeight = `${innerHeight - rect.bottom}px`
  JS

  SCROLL = <<~JS.strip.freeze
    // Avoid: runs, and measures every section, in every frame of a scroll.
    addEventListener("scroll", () => {
      current = sections.findLast((section) => section.getBoundingClientRect().top < 80)
    })

    // Write: the browser says when a section crosses the line.
    const observer = new IntersectionObserver(markCurrent, { rootMargin: "-80px 0px -60% 0px" })
    for (const section of sections) observer.observe(section)
  JS

  CHECK_TEST = <<~RUBY.strip.freeze
    # test/lib/ui_stylesheet_test.rb
    require "test_helper"
    require "lostcoords/ui/test/stylesheet_assertions"

    class UiStylesheetTest < ActiveSupport::TestCase
      include Lostcoords::Ui::Test::StylesheetAssertions

      test "no rule in the app's stylesheet restyles the whole page" do
        assert_lc_stylesheet(root: Rails.root)
      end
    end
  RUBY

  CHECK_PLAIN_RUBY = <<~RUBY.strip.freeze
    # bin/house-rules: plain Ruby, no Rails app booted. It builds a copy of the entry and writes
    # nothing into the app.
    require "bundler/setup"
    require "lostcoords/ui/stylesheet_check"

    allow = { "::selection" => "the selection colour has to name every element" }
    findings = Lostcoords::Ui::StylesheetCheck.for_app(root: Dir.pwd, allow:).findings
    abort findings.join("\\n") if findings.any?
  RUBY

  WORK_PLAYWRIGHT = <<~JS.strip.freeze
    // e2e/work.spec.mjs, for Playwright Test in Chromium
    import { execFileSync } from "node:child_process"
    import { test } from "@playwright/test"

    const gem = execFileSync("bundle", ["info", "--path", "lostcoords-ui"]).toString().trim()
    const { assertPageWork, assertWork } = await import(`${gem}/lib/lostcoords/ui/test/work_budget.mjs`)

    test("the group page stays at rest, and filtering forces no layout", async ({ page }) => {
      await page.goto("/groups/1")
      await assertPageWork(page)
      await assertWork(page, async () => {
        await page.getByRole("button", { name: "Filter" }).click()
        await page.getByText("3 expenses").waitFor()
      }, { layouts: 0, restyled: 50 })
    })
  JS

  WORK_CAPYBARA = <<~RUBY.strip.freeze
    # test/system/work_budget_test.rb, for Capybara with capybara-playwright-driver
    require "application_system_test_case"
    require "lostcoords/ui/test/work_assertions"

    class WorkBudgetTest < ApplicationSystemTestCase
      include Lostcoords::Ui::Test::WorkAssertions

      test "the group page stays at rest, and filtering forces no layout" do
        visit group_path(groups(:trip))
        assert_lc_page_work
        assert_lc_work(layouts: 0, restyled: 50) do
          click_on "Filter"
          assert_text "3 expenses"
        end
      end
    end
  RUBY

  WORK_FAILURE = <<~TEXT.strip.freeze
    Over the work budget on http://127.0.0.1:3000/groups/1:
    - the page at rest restyled in 30 of 30 frames, over the budget of 5, up to 1677 elements at once: <body class='antialiased'>: Inline CSS style declaration was mutated, by the app's tick (controllers/clock_controller.js:12)
    - forced 1 layout, over the budget of 0:
      - the app's measure (controllers/filter_controller.js:31) read the layout after <main id='main'>: Inline CSS style declaration was mutated, by the app's measure (controllers/filter_controller.js:30)
  TEXT

  CHECK_ALLOW = <<~RUBY.strip.freeze
    # config/application.rb: stylesheet: and each selector, as it reads in the built stylesheet,
    # with why it stays.
    config.lostcoords_ui.allow = {
      "stylesheet:::selection" => "the selection colour has to name every element"
    }
  RUBY

  MODULE_PRELOADS = <<~ERB.strip.freeze
    <%# app/views/layouts/application.html.erb, instead of javascript_importmap_tags %>
    <head>
      <%= stylesheet_link_tag "tailwind", "data-turbo-track": "reload" %>
      <%= javascript_inline_importmap_tag %>
      <%= lc_module_preload_tags %>
      <%= javascript_import_module_tag "application" %>
    </head>
    <body>
      <%= yield %>
      <%= lc_controller_preload_tags %>
    </body>
  ERB

  DELEGATION = <<~JS.strip.freeze
    // One listener on the document serves every favourite button, however many the page renders.
    document.addEventListener("click", (event) => {
      const button = event.target.closest("[data-favorite]")
      if (button) toggleFavorite(button)
    })
  JS

  TS_MODULES = <<~SH.strip.freeze
    bun build app/client.ts --splitting --outdir public/assets --metafile public/assets/meta.json
  SH

  TS_PRELOAD = <<~TSX.strip.freeze
    // app/preload.ts: the chunks the entry imports, however deep. A dynamic import() stays lazy.
    const { outputs } = await Bun.file("public/assets/meta.json").json()

    export function preloads(file = "./client.js", seen = new Set<string>()) {
      for (const { path, kind } of outputs[file]?.imports ?? [])
        if (kind === "import-statement" && !seen.has(path)) preloads(path, seen.add(path))
      return [...seen]
    }

    // app/layout.tsx, after the stylesheet link
    {preloads().map((file) => <link rel="modulepreload" href={`/assets/${file.slice(2)}`} />)}
    <script type="module" src="/assets/client.js"></script>
  TSX
end
