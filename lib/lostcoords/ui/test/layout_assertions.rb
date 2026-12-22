module Lostcoords::Ui
  module Test
    # Holds selected elements and scroll offsets steady during an in-place update. The browser
    # runs the same sampler as the Playwright Test assertion in @lostcoords/ui/testing.
    module LayoutAssertions
      MONITOR = File.read(File.expand_path("interaction_layout.mjs", __dir__))[/^export (function monitorLayout\(.*?^\})$/m, 1].freeze

      FOCUS_RING = File.read(File.expand_path("focus_ring.mjs", __dir__))[/^export (function focusRingProblems\(.*?^\})$/m, 1].freeze

      def assert_lc_focus_ring(target: nil, scope: nil, playwright: nil)
        playwright ||= page.driver.with_playwright_page(&:itself)
        problems = playwright.evaluate(FOCUS_RING, arg: { target:, scope: })
        assert problems.empty?, "Focus ring on #{playwright.url}:\n- #{problems.join("\n- ")}"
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
