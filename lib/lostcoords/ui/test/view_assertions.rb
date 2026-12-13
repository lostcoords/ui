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
    # them). Each finding prints its key: put it in config.lostcoords_ui.allow with the reason it may stay
    # ("views:path:rule", "views:path:rule:token", "views:path:line:rule" or a Regexp), a warning
    # included, which then stops printing; an entry no finding needs fails. rules: picks from
    # ViewCheck::KIT_RULES and ViewCheck::WEB_RULES; own: names the app's own lc-* classes (the
    # contract's allow entries too); exclude: takes globs of paths to leave unread. allow: is the older
    # way to pass the entries, deprecated. It returns the warnings.
    module ViewAssertions
      def assert_lc_views(root:, allow: nil, rules: ViewCheck::RULES.keys, own: [], exclude: [], warnings: true)
        check = ViewCheck.new(root:, allow: Allow.for(:views, legacy: allow), rules:, own: own + Allow.for(:contract).keys, exclude:)
        warn check.warnings.map { |warning| "warning: #{warning}#{ViewCheck.allow_hint(warning)}" }.join("\n") if warnings && check.warnings.any?
        assert check.failures.empty?, "lostcoords-ui #{VERSION}'s rules, broken (config.lostcoords_ui.allow takes each key, with the reason it may stay):\n#{check.failures.map { |failure| "#{failure}#{ViewCheck.allow_hint(failure)}" }.join("\n")}"
        check.warnings
      end
    end
  end
end
