require "lostcoords/ui/test/work_assertions"

module Lostcoords::Ui
  module Test
    # Page budgets for an app's own pages in its system tests: what a person waits for and sees as
    # a page loads, read in Chromium once it has finished loading. The same checks as
    # lostcoords/ui/test/page_budget.mjs, whose page-side functions this runs, for Capybara with
    # capybara-playwright-driver (or a playwright-ruby-client page passed as playwright:).
    #
    #   class PageBudgetTest < ApplicationSystemTestCase
    #     include Lostcoords::Ui::Test::PageAssertions
    #
    #     test "the places page stays light" do
    #       visit places_path
    #       assert_lc_page html_bytes: 60_000, elements: 1_200, controllers: 10
    #     end
    #   end
    #
    # html_bytes: the HTML as sent, uncompressed. elements: in the loaded document. controllers:
    # Stimulus controllers named in data-controller. cls: the layout shift score while loading, to
    # three decimals. long_tasks: tasks of 50 ms or more while loading, the one measure that
    # depends on the machine. back: Back can bring the page back from Turbo's cache and nothing
    # keeps it out of the bfcache (an unload listener, Cache-Control: no-store). largest_image: the
    # largest image in the first screen, when it covers a tenth of it, has fetchpriority="high" and
    # no loading="lazy". work: assert_lc_page_work's checks (true, false, or its options).
    # resources: optional encoded response-body budgets for a cold load's same-origin assets.
    # Pass the full navigation as a block so the assertion can observe redirects.
    # A budget set to nil or false is not checked. The page has to be a full load, not a Turbo
    # visit. In another browser each assertion skips the test: keep budgets in tests of their own.
    module PageAssertions
      include WorkAssertions

      SOURCE = File.read(File.expand_path("page_budget.mjs", __dir__))
      # The page-side functions of page_budget.mjs, each whole: from its export to its closing brace.
      MEASURE = SOURCE[/^export (async function measurePage\(.*?^\})$/m, 1]
      BACK = SOURCE[/^export (async function backProblems\(.*?^\})$/m, 1]
      BUDGET = { html_bytes: 100_000, elements: 1_400, controllers: 50, cls: 0, long_tasks: 0, back: true, largest_image: true, work: true, resources: nil }.freeze

      # Returns the measures: { "htmlBytes" =>, "elements" =>, "controllers" =>, "cls" =>,
      # "longTasks" =>, "largestImage" =>, plus "resources" when requested }.
      def assert_lc_page(app: nil, playwright: nil, **budget, &navigate)
        unknown = budget.keys - BUDGET.keys
        raise ArgumentError, "assert_lc_page has no budget #{unknown.join(", ")}; it measures #{BUDGET.keys.join(", ")}" if unknown.any?

        playwright = lc_work_page(playwright)
        limits = BUDGET.merge(budget)
        collect = !limits[:resources].nil? && limits[:resources] != false
        if collect && !navigate
          raise ArgumentError, "resources needs a block with a full navigation, such as { visit places_path }"
        end

        finished = []
        record = ->(request) { finished << request }
        before = playwright.evaluate("() => performance.timeOrigin") if collect
        playwright.on("requestfinished", record) if collect
        begin
          navigate&.call
          playwright.wait_for_load_state(state: "networkidle")
          unless collect
            playwright.evaluate(<<~JS)
              () => import("lostcoords/ui").then((ui) => ui.started?.(), () => {})
            JS
          end
          cutoff = playwright.evaluate("() => performance.now()") if collect
          requests = finished.reject(&:redirected_to).map do |request|
            chain = []
            while request
              chain.unshift(request.url)
              request = request.redirected_from
            end
            chain
          end
          names = limits.transform_keys { it.to_s.gsub(/_([a-z])/) { it[1].upcase } }
          result = playwright.evaluate(MEASURE, arg: { budget: names, before:, cutoff:, requests: })
        ensure
          playwright.off("requestfinished", record) if collect
        end
        problems = result.fetch("problems")
        if limits[:work]
          problems.concat(lc_page_work_problems(**(limits[:work] == true ? {} : limits[:work]), app:, playwright:))
        end
        problems.concat(playwright.evaluate(BACK, arg: lc_unload_listeners(playwright))) if limits[:back]
        assert problems.empty?, "Over the page budget on #{playwright.url}:\n#{problems.map { "- #{it}" }.join("\n")}"
        result.fetch("measures")
      end

      private
        # The window's unload listeners as Chromium's DevTools list them: { name, url, line }.
        def lc_unload_listeners(playwright)
          cdp = playwright.context.new_cdp_session(playwright)
          scripts = {}
          cdp.on("Debugger.scriptParsed", ->(event) { scripts[event["scriptId"]] = event["url"] })
          cdp.send_message("Debugger.enable")
          window = cdp.send_message("Runtime.evaluate", params: { expression: "window", objectGroup: "lostcoords-page-budget" })
          listeners = cdp.send_message("DOMDebugger.getEventListeners", params: { objectId: window.dig("result", "objectId") })
          found = listeners.fetch("listeners").select { it["type"] == "unload" }.map do |listener|
            name = listener.dig("handler", "description").to_s[/\A(?:async\s+)?function\s*([\w$]*)/, 1]
            { name:, url: scripts[listener["scriptId"]].to_s, line: listener["lineNumber"] + 1 }
          end
          cdp.send_message("Runtime.releaseObjectGroup", params: { objectGroup: "lostcoords-page-budget" })
          cdp.send_message("Debugger.disable")
          found
        ensure
          cdp&.detach
        end
    end
  end
end
