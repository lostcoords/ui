require "lostcoords/ui/view_check"

module Lostcoords::Ui
  module Test
    # For an app's own test: its views, helpers, scripts and stylesheets use the kit as it asks, and
    # keep the general web rules.
    #
    #   class UiViewsTest < ActiveSupport::TestCase
    #     include Lostcoords::Ui::Test::ViewAssertions
    #     test("the app uses the kit as it asks") { assert_lc_views(root: Rails.root) }
    #   end
    #
    # It reads app/ (ERB as Ruby, with Prism, so a call that spans lines counts) and fails with one
    # line per finding: path:line, the rule and what to do instead. Rule 7's findings, a behaviour
    # the kit has built again by hand, are warnings: printed, never failed (warnings: false hides
    # them). allow: maps "path:rule", "path:rule:token", "path:line:rule" or a Regexp to the reason it may stay; an
    # entry no finding needs fails. rules: picks from ViewCheck::KIT_RULES and ViewCheck::WEB_RULES;
    # own: names the app's own lc-* classes, as assert_lc_contract's allow: does; exclude: takes
    # globs of paths to leave unread. It returns the warnings.
    module ViewAssertions
      def assert_lc_views(root:, allow: {}, rules: ViewCheck::RULES.keys, own: [], exclude: [], warnings: true)
        check = ViewCheck.new(root:, allow:, rules:, own:, exclude:)
        warn check.warnings.map { |warning| "warning: #{warning}" }.join("\n") if warnings && check.warnings.any?
        assert check.failures.empty?, "lostcoords-ui #{VERSION}'s rules, broken (allow: takes \"path:rule\" with the reason it may stay):\n#{check.failures.join("\n")}"
        check.warnings
      end
    end
  end
end
