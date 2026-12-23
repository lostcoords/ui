module Lostcoords::Ui
  module Test
    # Holds selected elements and scroll offsets steady during an in-place update. The browser
    # runs the same sampler as the Playwright Test assertion in @lostcoords/ui/testing.
    module LayoutAssertions
      SCREEN = File.read(File.expand_path("screen_layout.mjs", __dir__))[/^export (function screenLayoutProblems\(.*?^\})$/m, 1].freeze

      def assert_lc_screen_layout(scope: nil, touch: nil, playwright: nil)
        playwright ||= page.driver.with_playwright_page(&:itself)
        problems = playwright.evaluate(SCREEN, arg: { scope:, touch: }.compact)
        assert problems.empty?, "Screen layout on #{playwright.url}:\n- #{problems.join("\n- ")}"
      end

      SHARED = File.read(File.expand_path("shared_layout.mjs", __dir__))[/^export (async function sharedLayout\(.*?^\})$/m, 1].freeze

      def assert_lc_shared_layout(anchors: nil, tolerance: 1, playwright: nil)
        playwright ||= page.driver.with_playwright_page(&:itself)
        options = { anchors:, tolerance: }.compact
        before = playwright.evaluate(SHARED, arg: options)
        assert before.fetch("problems").empty?, before.fetch("problems").join("\n")
        yield
        after = playwright.evaluate(SHARED, arg: options.merge(before:))
        assert after.fetch("problems").empty?, after.fetch("problems").join("\n")
      end

      MONITOR = File.read(File.expand_path("interaction_layout.mjs", __dir__))[/^export (function monitorLayout\(.*?^\})$/m, 1].freeze

      FOCUS_RING = File.read(File.expand_path("focus_ring.mjs", __dir__))[/^export (function focusRingProblems\(.*?^\})$/m, 1].freeze

      def assert_lc_focus_ring(target: nil, scope: nil, playwright: nil)
        playwright ||= page.driver.with_playwright_page(&:itself)
        problems = playwright.evaluate(FOCUS_RING, arg: { target:, scope: })
        assert problems.empty?, "Focus ring on #{playwright.url}:\n- #{problems.join("\n- ")}"
      end

      def assert_lc_tab_walk(scope: nil, playwright: nil)
        playwright ||= page.driver.with_playwright_page(&:itself)
        engine = playwright.context.browser.browser_type.name
        walk = playwright.evaluate_handle(FOCUS_RING, arg: { scope:, walk: true, firefox: engine == "firefox" })
        loop do
          playwright.keyboard.press(engine == "webkit" ? "Alt+Tab" : "Tab")
          problems = walk.evaluate("(step) => step()")
          next unless problems
          assert problems.empty?, "Tab walk on #{playwright.url}:\n- #{problems.join("\n- ")}"
          break
        end
      ensure
        walk&.dispose
      end

      def assert_lc_stable_layout(elements:, settle: nil, tolerance: 1, scroll: nil, playwright: nil)
        playwright ||= page.driver.with_playwright_page(&:itself)
        monitor = playwright.evaluate_handle(MONITOR, arg: { elements:, tolerance:, scroll: })
        begin
          yield
          settle&.call
          problems = monitor.evaluate("(stop) => stop(true)")
        ensure
          stop_lc_layout_monitor(monitor) unless problems
          monitor.dispose
        end
        assert problems.empty?, "Layout moved during interaction on #{playwright.url}:\n- #{problems.join("\n- ")}"
      end

      private
        def stop_lc_layout_monitor(monitor)
          monitor.evaluate("(stop) => stop(false)")
        rescue Playwright::Error
          # An action that navigates or closes the page can already have rejected.
        end
    end
  end
end
