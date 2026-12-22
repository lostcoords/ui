# The code on the testing guide: the checks the gem ships for an app's own tests, a system-test helper that waits for the kit.
require "lostcoords/ui/view_check"

module DocsTesting
  MINOR = "#{Lostcoords::Ui::VERSION.split(".").first(2).join(".")}.0".freeze

  VIEWS = <<~RUBY.strip.freeze
    # test/lib/ui_views_test.rb
    require "test_helper"
    require "lostcoords/ui/test/view_assertions"

    class UiViewsTest < ActiveSupport::TestCase
      include Lostcoords::Ui::Test::ViewAssertions

      test "the app uses the kit as it asks" do
        assert_lc_views(root: Rails.root, own: %w[lc-own-thing])
      end
    end

    # config/application.rb: what it accepts, with the reason
    config.lostcoords_ui.allow = {
      "views:app/views/maps/_pin.html.erb:restyle" => "the pin sits on a map tile the kit doesn't draw"
    }
  RUBY

  FIX = <<~SHELL.strip.freeze
    bin/rails "lostcoords_ui:fix[spacing_step]"          # lists each change, writes nothing
    WRITE=1 bin/rails "lostcoords_ui:fix[spacing_step]"  # saves them
  SHELL

  COMPONENTS = <<~RUBY.strip.freeze
    # test/lib/ui_stylesheet_test.rb, with Lostcoords::Ui::Test::StylesheetAssertions included
    test("the stylesheet holds every component the app renders") { assert_lc_components(root: Rails.root) }
  RUBY

  STRICT = <<~TEXT.strip.freeze
    lc_badge has no variant: option; did you mean tone: :primary?
    loading: was removed in 0.24.0; use busy:
    Invalid size: :xl for lc_button. Expected one of: :sm, :md, :lg
  TEXT

  TS_VIEWS = <<~TS.strip.freeze
    // test/views.test.ts
    import { expect, test } from "bun:test"
    import { checkViews, failures } from "@lostcoords/ui/check"

    test("the views follow the kit's rules", () => {
      expect(failures(checkViews({ root: "." }))).toEqual([])
    })
  TS

  CHECKS = <<~RUBY.strip.freeze
    # test/lib/ui_checks_test.rb: contract, views, stylesheet, components, motion and agents
    require "test_helper"
    require "lostcoords/ui/test/checks_assertions"

    class UiChecksTest < ActiveSupport::TestCase
      include Lostcoords::Ui::Test::ChecksAssertions

      test("the app keeps to the kit") { assert_lc_checks(root: Rails.root) }
    end
  RUBY

  ALLOW = <<~RUBY.strip.freeze
    # config/application.rb: what the checks accept, each key as the finding prints it
    # (its "allow:" hint), with the reason it stays.
    config.lostcoords_ui.allow = {
      "contract:lc-own-thing" => "a class of the app's own that shares the prefix",
      "views:app/views/x.html.erb:kit_class" => "why it may stay",
      "views:app/javascript/share.js:rebuilt:navigator.share" => "shares a PNG it draws after the press",
      "stylesheet:::selection" => "the selection colour has to name every element",
      "motion:linear:.progress-bar" => "it fills at a constant rate"
    }
  RUBY

  CONTRACT = <<~RUBY.strip.freeze
    # test/lib/ui_contract_test.rb
    require "test_helper"
    require "lostcoords/ui/test/contract_assertions"

    class UiContractTest < ActiveSupport::TestCase
      include Lostcoords::Ui::Test::ContractAssertions

      test "the app uses only what lostcoords-ui publishes" do
        assert_lc_contract(root: Rails.root)
      end
    end
  RUBY

  AGENTS = <<~RUBY.strip.freeze
    # test/lib/ui_agents_test.rb
    require "test_helper"
    require "lostcoords/ui/test/agents_assertions"

    class UiAgentsTest < ActiveSupport::TestCase
      include Lostcoords::Ui::Test::AgentsAssertions

      test("AGENTS.md has the kit's block for this version") { assert_lc_agents(root: Rails.root) }
    end
  RUBY

  SYSTEM_HELPER = <<~RUBY.strip.freeze
    # test/application_system_test_case.rb
    class ApplicationSystemTestCase < ActionDispatch::SystemTestCase
      driven_by :selenium, using: :headless_chrome

      # Waits until every kit behaviour the page's markup has asked for has started.
      def wait_for_lc_ui
        page.evaluate_async_script(<<~JS)
          const done = arguments[arguments.length - 1]
          import("lostcoords/ui").then((ui) => ui.started()).then(() => done())
        JS
      end
    end
  RUBY

  SYSTEM_TEST = <<~RUBY.strip.freeze
    test "a change asks before leaving" do
      visit edit_post_path(posts(:draft))
      wait_for_lc_ui

      fill_in "Title", with: "A new title"
      assert_selector "form[data-lc-dirty]"

      click_on "Posts"
      within("dialog[open]") { click_on "Cancel" }
      assert_no_selector "dialog[open]"
      assert_field "Title", with: "A new title"
    end
  RUBY

  WAITS = <<~RUBY.strip.freeze
    assert_no_selector "html[aria-busy]"                 # Turbo's visit has rendered
    assert_no_selector "form[data-lc-pending]"           # the form's request has answered
    assert_no_selector "form[data-lc-validating]"        # live validation has answered
    assert_selector "turbo-frame#activity[complete]"     # a lazy frame has loaded
    assert_selector "[data-slot=toast]", text: "Saved"   # a toast has arrived
  RUBY

  TS_WORK = <<~TS.strip.freeze
    // e2e/work.spec.ts, for Playwright Test in Chromium
    import { test } from "@playwright/test"
    import { assertPageWork, assertWork } from "@lostcoords/ui/testing"

    test("the group page stays at rest, and filtering forces no layout", async ({ page }) => {
      await page.goto("/groups/1")
      await assertPageWork(page)
      await assertWork(page, async () => {
        await page.getByRole("button", { name: "Filter" }).click()
        await page.getByText("3 expenses").waitFor()
      }, { layouts: 0, restyled: 50 })
    })
  TS

  SHARED_LAYOUT = <<~TS.strip.freeze
    import { assertSharedLayout } from "@lostcoords/ui/testing"

    await page.goto("/groups")
    await assertSharedLayout(page, () => page.goto("/expenses"), {
      anchors: { main: ["left", "right"], h1: ["left", "top"] },
    })
  TS

  SHARED_LAYOUT_CAPYBARA = <<~RUBY.strip.freeze
    require "lostcoords/ui/test/layout_assertions"

    class SharedLayoutTest < ApplicationSystemTestCase
      include Lostcoords::Ui::Test::LayoutAssertions

      test "the heading and gutters line up" do
        visit groups_path
        assert_lc_shared_layout(anchors: { "main" => %w[left right], "h1" => %w[left top] }) do
          visit expenses_path
        end
      end
    end
  RUBY

  STABLE_LAYOUT = <<~TS.strip.freeze
    import { assertStableLayout } from "@lostcoords/ui/testing"

    // The list can adjust its scroll offset to keep the row in view.
    await assertStableLayout(page, () => page.getByRole("button", { name: "Show new expenses" }).click(), {
      elements: ["#expenses-heading", "#current-expense"],
      scroll: false,
      settle: () => page.getByText("New expense", { exact: true }).waitFor(),
    })

    // Open the loading dialog while its content request is held.
    const response = Promise.withResolvers<void>()
    await page.route("**/expenses/1/details", async (route) => {
      await response.promise
      await route.continue()
    })
    await page.getByRole("link", { name: "Open expense" }).click()
    await page.getByRole("dialog").waitFor()

    await assertStableLayout(page, async () => response.resolve(), {
      elements: ["#expense-title", "#expense-close"],
      settle: () => page.getByRole("dialog").getByText("Expense details").waitFor(),
    })
  TS

  STABLE_LAYOUT_CAPYBARA = <<~RUBY.strip.freeze
    require "lostcoords/ui/test/layout_assertions"

    class ExpenseTest < ApplicationSystemTestCase
      include Lostcoords::Ui::Test::LayoutAssertions

      test "opening expense details keeps the controls in place" do
        visit expenses_path
        click_on "Open expense"

        assert_lc_stable_layout(elements: ["#expense-title", "#expense-close"]) do
          click_on "Load expense details"
          assert_text "Expense details"
        end
      end
    end
  RUBY

  TS_STARTED = <<~TS.strip.freeze
    import { started } from "@lostcoords/ui/testing"

    await page.goto("/posts/1/edit")
    await started(page)                                    // an importmap names lostcoords/ui
    await started(page, { entry: "/assets/client.js" })    // a bundled page: the entry exports started
  TS

  TS_ENTRY_STARTED = <<~TS.strip.freeze
    // app/client.ts
    import "htmx.org"
    import "@lostcoords/ui/hosts/htmx"

    export { started } from "@lostcoords/ui/hosts/htmx"
  TS

  TS_WAITS = <<~TS.strip.freeze
    await expect(page.locator("form[data-lc-pending]")).toHaveCount(0)   // the form's request has answered
    await expect(page.locator("form[data-lc-validating]")).toHaveCount(0) // live validation has answered
    await expect(page.locator("#activity[complete]")).toBeVisible()      // a lazy frame has loaded
    await expect(page.locator("[data-slot=toast]", { hasText: "Saved" })).toBeVisible()
    await settled(page)                                                  // every animation has ended
  TS

  PAGE_PLAYWRIGHT = <<~JS.strip.freeze
    // e2e/pages.spec.mjs, for Playwright Test in Chromium
    import { execFileSync } from "node:child_process"
    import { test } from "@playwright/test"

    const gem = execFileSync("bundle", ["info", "--path", "lostcoords-ui"]).toString().trim()
    const { assertPage } = await import(`${gem}/lib/lostcoords/ui/test/page_budget.mjs`)

    test("the places page stays light", async ({ page }) => {
      await assertPage(page, {
        navigate: () => page.goto("/places"),
        htmlBytes: 60_000,
        elements: 1_200,
        controllers: 10,
        resources: { scripts: 90_000, images: 150_000 },
      })
    })
  JS

  PAGE_CAPYBARA = <<~RUBY.strip.freeze
    # test/system/page_budget_test.rb, for Capybara with capybara-playwright-driver
    require "application_system_test_case"
    require "lostcoords/ui/test/page_assertions"

    class PageBudgetTest < ApplicationSystemTestCase
      include Lostcoords::Ui::Test::PageAssertions

      test "the places page stays light" do
        assert_lc_page html_bytes: 60_000, elements: 1_200, controllers: 10,
          resources: { scripts: 90_000, images: 150_000 } do
          visit places_path
        end
      end
    end
  RUBY

  PAGE_FAILURE = <<~TEXT.strip.freeze
    Over the page budget on http://127.0.0.1:3000/places:
    - the HTML is 491,208 bytes, over the budget of 60,000; <ul id='places'> holds 94% of it in 60 children
    - images loaded 158,402 bytes across 12 requests, over the budget of 150,000: /photos/harbour.webp (95,742 bytes), /photos/station.webp (18,645 bytes), /photos/garden.webp (13,386 bytes)
  TEXT

  PAGE_TS = <<~TS.strip.freeze
    // e2e/pages.spec.ts, for Playwright Test in Chromium
    import { test } from "@playwright/test"
    import { assertPage } from "@lostcoords/ui/testing"

    test("the places page stays light", async ({ page }) => {
      await assertPage(page, {
        navigate: () => page.goto("/places"),
        htmlBytes: 60_000,
        elements: 1_200,
        controllers: 10,
        resources: { scripts: 90_000, images: 150_000 },
      })
    })
  TS

  PAGE_COMPRESSION = <<~SHELL.strip.freeze
    RAILS_ENV=production SECRET_KEY_BASE_DUMMY=1 bin/rails assets:precompile
    RAILS_ENV=production THRUSTER_HTTP_PORT=4100 bundle exec thrust bin/rails server

    # From a second shell, check the route and a digested script URL.
    curl -fsS -D - -o /dev/null -H 'Accept-Encoding: gzip' http://127.0.0.1:4100/places
  SHELL
end
