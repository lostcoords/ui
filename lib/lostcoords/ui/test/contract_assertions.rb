require "lostcoords/ui/contract"

module Lostcoords::Ui
  module Test
    # For an app's own test: every kit hook the app uses still exists.
    #
    #   class UiContractTest < ActiveSupport::TestCase
    #     include Lostcoords::Ui::Test::ContractAssertions
    #     test("the app uses only what the kit publishes") { assert_lc_contract(root: Rails.root) }
    #   end
    #
    # It reads app/ for lc-* classes, --lc-* variables, data-lc-* attributes and lc-…: events, and
    # fails on each the kit's contract doesn't list, and on the kit's private --_lc-* variables.
    # allow: names the app's own that share the prefix.
    module ContractAssertions
      SOURCES = Contract::APP_SOURCES

      def assert_lc_contract(root:, allow: [])
        unknown = Contract.unpublished(root:, allow:).map { |path, line, name| "#{path}:#{line}: #{name}" }
        assert unknown.empty?, "Not in lostcoords-ui #{Lostcoords::Ui::VERSION}'s contract (see CHANGELOG.md for what replaced it, or pass allow: for the app's own; --_lc-* is the kit's private):\n#{unknown.uniq.join("\n")}"
      end
    end
  end
end
