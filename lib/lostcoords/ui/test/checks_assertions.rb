require "lostcoords/ui/test/contract_assertions"
require "lostcoords/ui/test/view_assertions"
require "lostcoords/ui/test/stylesheet_assertions"
require "lostcoords/ui/test/motion_assertions"
require "lostcoords/ui/test/agents_assertions"

module Lostcoords::Ui
  module Test
    # For an app's own test: every check the kit has, in one line, so a check added in a later release
    # reaches the app on upgrade. What the app accepts is config.lostcoords_ui.allow, read by each.
    #
    #   class UiChecksTest < ActiveSupport::TestCase
    #     include Lostcoords::Ui::Test::ChecksAssertions
    #     test("the app keeps to the kit") { assert_lc_checks(root: Rails.root) }
    #   end
    #
    # It runs assert_lc_contract, assert_lc_views, assert_lc_stylesheet, assert_lc_components,
    # assert_lc_motion and assert_lc_agents, each failing as it does alone. Warnings are returned, as
    # assert_lc_views returns them. A check outside it (assert_lc_page, in a system test) is its own.
    module ChecksAssertions
      include ContractAssertions
      include ViewAssertions
      include StylesheetAssertions
      include MotionAssertions
      include AgentsAssertions

      def assert_lc_checks(root:, **views)
        assert_lc_contract(root:)
        warnings = assert_lc_views(root:, **views)
        assert_lc_stylesheet(root:)
        assert_lc_components(root:)
        assert_lc_motion(root:)
        assert_lc_agents(root:)
        warnings
      end
    end
  end
end
