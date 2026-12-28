# The Capybara variant of the page budgets (lostcoords/ui/test/page_assertions), on the docs
# export at BASE_URL, in a playwright-ruby-client Chromium: the same pages and answers as
# page_budget.spec.js, which runs this file.
require "bundler/setup"
require "minitest/autorun"
require "playwright"
require "lostcoords/ui/test/page_assertions"

class PageAssertionsTest < Minitest::Test
  include Lostcoords::Ui::Test::PageAssertions

  BASE_URL = ENV.fetch("BASE_URL")
  SOURCE = File.read(File.expand_path("app_module.js", __dir__))
  EXECUTION = Playwright.create(playwright_cli_executable_path: File.expand_path("../../../node_modules/.bin/playwright", __dir__))
  BROWSER = EXECUTION.playwright.chromium.launch
  Minitest.after_run do
    BROWSER.close
    EXECUTION.stop
  end
  # The size budgets off, for the tests of one other measure.
  ONLY = { html_bytes: nil, elements: nil, controllers: nil, work: false }.freeze

  def setup
    @context = BROWSER.new_context(viewport: { width: 1440, height: 900 })
    # The docs never reach the network: any other host answers at once with nothing.
    @context.route(%r{\Ahttps?://(?!#{Regexp.escape(URI(BASE_URL).host)}[:/])}, ->(route, _) { route.fulfill(contentType: "text/javascript", body: "") })
    @page = @context.new_page
    @page.route("**/assets/controllers/page_probe.js", ->(route, _) { route.fulfill(contentType: "text/javascript", body: SOURCE) })
  end

  def teardown = @context.close

  # Loose on purpose: a page under its budgets passes; the docs pages' own budgets are in performance.spec.js.
  def test_a_docs_page_within_its_budgets_passes_and_gives_its_measures
    # The fixture's cold-load timings are reported by performance.spec.js.
    # This checks the API. The deliberate blocking test below stays strict.
    timing = ENV["LCUI_REPORT_LOAD_TIMES"] == "1" ? nil : 0
    measures = assert_lc_page(long_tasks: timing, html_bytes: 400_000, elements: 4_000, controllers: 40, resources: {}, playwright: @page) { visit "components/menu" }
    assert_equal [ 0, nil ], measures.values_at("cls", "largestImage")
    assert_operator measures.fetch("longTasks"), :>=, 0
    assert_operator measures.dig("resources", "scripts", "bytes"), :>, 0
    failure = assert_raises(Minitest::Assertion) do
      assert_lc_page(**ONLY, resources: { scripts: 0 }, playwright: @page) { visit "components/menu" }
    end
    assert_match(/scripts loaded [\d,]+ bytes across \d+ requests, over the budget of 0: .*\.js/, failure.message)
  end

  def test_a_page_over_its_size_budgets_fails_naming_what_holds_most_of_it_and_its_controllers
    visit "stress/carousel"
    failure = assert_raises(Minitest::Assertion) { assert_lc_page(**ONLY, html_bytes: 50_000, elements: 500, controllers: 10, playwright: @page) }
    assert_match(/the HTML is [\d,]+ bytes, over the budget of 50,000; <main id='stress'[^>]*> holds \d+% of it in \d+ children/, failure.message)
    assert_match(/the page names 6\d Stimulus controllers, over the budget of 10: lc-carousel ×60/, failure.message)
  end

  def test_a_long_task_fails_naming_the_function_and_its_script
    visit "components/menu"
    with_app_module
    @page.evaluate("() => window.pageProbe.blockSoon()")
    failure = assert_raises(Minitest::Assertion) { assert_lc_page(**ONLY, playwright: @page) }
    assert_match(%r{[1-9]\d* tasks? of 50 ms or more while loading, over the budget of 0:[^\n]*?\d+ ms at [\d,]+ ms, in block \(controllers/page_probe\.js\)}, failure.message)
  end

  def test_what_keeps_back_from_a_cache_fails_naming_the_listener
    visit "components/menu"
    with_app_module
    @page.evaluate("() => window.pageProbe.listenForUnload()")
    failure = assert_raises(Minitest::Assertion) { assert_lc_page(**ONLY, playwright: @page) }
    line = SOURCE.lines.index { it.include?("function flush") } + 1
    assert_includes failure.message, "Back can't use the bfcache: an unload listener, flush (controllers/page_probe.js:#{line})"
  end

  def test_an_unknown_budget_raises_naming_the_measures
    error = assert_raises(ArgumentError) { assert_lc_page(dom_nodes: 10, playwright: @page) }
    assert_match(/assert_lc_page has no budget dom_nodes; it measures html_bytes, elements/, error.message)
  end

  private
    def visit(path)
      @page.goto("#{BASE_URL}/#{path}.html")
      @page.wait_for_function("() => window.Stimulus")
      @page.evaluate(%(() => import("lostcoords/ui").then((ui) => ui.started())))
    end

    def with_app_module
      @page.add_script_tag(type: "module", content: %(import * as probe from "/assets/controllers/page_probe.js"; window.pageProbe = probe))
      @page.wait_for_function("() => window.pageProbe")
    end
end
