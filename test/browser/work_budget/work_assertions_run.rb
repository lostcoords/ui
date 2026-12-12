# The Capybara variant of the work budgets (lostcoords/ui/test/work_assertions), on the docs
# export at BASE_URL, in a playwright-ruby-client Chromium: the same pages and answers as
# work_budget.spec.js, which runs this file.
require "bundler/setup"
require "minitest/autorun"
require "playwright"
require "lostcoords/ui/test/work_assertions"

class WorkAssertionsTest < Minitest::Test
  include Lostcoords::Ui::Test::WorkAssertions

  BASE_URL = ENV.fetch("BASE_URL")
  SOURCE = File.read(File.expand_path("app_module.js", __dir__))
  EXECUTION = Playwright.create(playwright_cli_executable_path: File.expand_path("../../../node_modules/.bin/playwright", __dir__))
  BROWSER = EXECUTION.playwright.chromium.launch
  Minitest.after_run do
    BROWSER.close
    EXECUTION.stop
  end

  # Every running animation has finished, as support.js's settled waits.
  SETTLED = <<~JS.freeze
    () => document.getAnimations()
      .filter((animation) => animation.effect?.target?.checkVisibility())
      .filter((animation) => !(window.ScrollTimeline && animation.timeline instanceof ScrollTimeline))
      .every((animation) => animation.playState !== "running" && animation.playState !== "pending")
  JS

  def setup
    @context = BROWSER.new_context(viewport: { width: 1440, height: 900 })
    # The docs never reach the network: any other host answers at once with nothing.
    @context.route(%r{\Ahttps?://(?!#{Regexp.escape(URI(BASE_URL).host)}[:/])}, ->(route, _) { route.fulfill(contentType: "text/javascript", body: "") })
    @page = @context.new_page
    @page.route("**/assets/controllers/work_probe.js", ->(route, _) { route.fulfill(contentType: "text/javascript", body: SOURCE) })
  end

  def teardown = @context.close

  def test_a_docs_page_within_its_budgets_passes
    visit "components/menu"
    assert_lc_page_work(playwright: @page)
  end

  def test_a_page_whose_script_restyles_it_in_every_frame_fails_naming_the_script_and_its_write
    visit "components/menu"
    with_app_module
    @page.evaluate("() => window.workProbe.tick()")
    failure = assert_raises(Minitest::Assertion) { assert_lc_page_work(playwright: @page) }
    assert_match(/the page at rest restyled in \d+ of 30 frames, over the budget of 5, up to \d+ elements at once: <body[^>]*>: Inline CSS style declaration was mutated, by the app's #{at("tick", "setProperty")}/, failure.message)
  end

  def test_an_apps_rule_that_restyles_past_an_added_node_fails_naming_the_has_it_matched
    visit "components/menu"
    @page.add_style_tag(content: "main:has(> .probe-item) { --probe: 1; }")
    failure = assert_raises(Minitest::Assertion) { assert_lc_page_work(playwright: @page) }
    assert_match(/a list item with classes in main restyled \d+ elements, over the budget of 10: <main id='main'>.*: Affected by :has\(\)/, failure.message)
  end

  def test_a_large_first_element_in_main_hidden_and_shown_is_within_the_budget
    visit "components/menu"
    @page.evaluate(<<~JS)
      () => {
        const large = document.createElement("section")
        large.innerHTML = "<p>Probe</p>".repeat(60)
        document.querySelector("main").prepend(large)
      }
    JS
    assert_lc_page_work(playwright: @page)
  end

  def test_a_layout_the_app_forces_fails_naming_its_read_and_the_write_before_it
    visit "components/menu"
    with_app_module
    @page.evaluate(<<~JS)
      () => {
        const button = document.createElement("button")
        button.id = "work-probe"
        button.textContent = "Probe"
        document.querySelector("main").prepend(button)
      }
    JS
    settled
    failure = assert_raises(Minitest::Assertion) { assert_lc_work(playwright: @page) { @page.click("#work-probe") } }
    assert_match(/forced 1 layout, over the budget of 0:\n  - the app's #{at("measure", "offsetHeight")} read the layout after <main id='main'>: Inline CSS style declaration was mutated, by the app's #{at("measure", "paddingTop")}/, failure.message)
  end

  def test_a_layout_the_kit_forces_is_the_kits_within_a_budget_that_allows_it
    work = assert_lc_work(layouts: 1, restyled: 50, playwright: @page, &open_menu)
    assert_empty work.layouts.select { it.forced && it.app }

    failure = assert_raises(Minitest::Assertion) { assert_lc_work(playwright: @page, &open_menu) }
    assert_match(%r{forced 1 layout, over the budget of 0:\n  - the kit's \w+ \(lostcoords/ui/helpers/\w+\.js:\d+\) read the layout}, failure.message)
  end

  def test_a_scripts_animation_fails_the_page_at_rest_and_passes_where_animating_names_it
    visit "components/menu"
    with_app_module
    @page.evaluate("() => window.workProbe.lottie()")
    failure = assert_raises(Minitest::Assertion) { assert_lc_page_work(playwright: @page) }
    assert_match(/the page at rest restyled in \d+ of 30 frames, over the budget of 5/, failure.message)
    assert_lc_page_work(animating: "#lottie", playwright: @page)
    assert_raises(Minitest::Assertion) { assert_lc_page_work(animating: "#other", playwright: @page) }
  end

  def test_a_restyle_by_an_animating_script_counts_past_the_budget_only_beyond_what_animates
    visit "components/menu"
    with_app_module
    @page.evaluate("() => window.workProbe.lottie()")
    failure = assert_raises(Minitest::Assertion) { assert_lc_work(restyled: 10, playwright: @page) { @page.wait_for_timeout(100) } }
    assert_match(/the largest restyle reached \d+ elements, over the budget of 10, in a frame/, failure.message)
    assert_lc_work(restyled: 10, animating: "#lottie", playwright: @page) { @page.wait_for_timeout(100) }
  end

  private
    def visit(path)
      @page.goto("#{BASE_URL}/#{path}.html")
      @page.wait_for_function("() => window.Stimulus")
      @page.evaluate(%(() => import("lostcoords/ui").then((ui) => ui.started())))
    end

    def settled = @page.wait_for_function(SETTLED)

    def with_app_module
      @page.add_script_tag(type: "module", content: %(import * as probe from "/assets/controllers/work_probe.js"; window.workProbe = probe))
      @page.wait_for_function("() => window.workProbe")
    end

    def at(name, text) = Regexp.escape("#{name} (controllers/work_probe.js:#{SOURCE.lines.index { it.include?(text) } + 1})")

    # Visits the menu page with the pointer on the trigger, and returns the opening.
    def open_menu
      visit "components/menu"
      trigger = @page.get_by_role("button", name: "Project actions", exact: true)
      trigger.hover
      settled
      lambda do
        trigger.click
        @page.get_by_role("menu").wait_for
        settled
      end
    end
end
