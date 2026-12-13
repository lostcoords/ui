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
    # config.lostcoords_ui.allow takes "contract:" and a name, with the reason, for the app's own that
    # share the prefix; an entry no source uses fails. allow: (an array of names) is the older way,
    # deprecated.
    module ContractAssertions
      SOURCES = Contract::APP_SOURCES

      def assert_lc_contract(root:, allow: nil)
        allowed = Allow.for(:contract, legacy: allow)
        used = Contract.unpublished(root:)
        unknown = used.reject { |_, _, name| allowed.key?(name) }.map { |path, line, name| %(#{path}:#{line}: #{name} (allow: #{"contract:#{name}".inspect})) }
        stale = allowed.keys - used.map(&:last)
        problems = unknown.uniq + stale.map { |name| %("contract:#{name}" is allowed, but no source uses it any more; delete it from the allowlist) }
        assert problems.empty?, "Not in lostcoords-ui #{Lostcoords::Ui::VERSION}'s contract (see CHANGELOG.md for what replaced it, or put config.lostcoords_ui.allow \"contract:name\" with a reason for the app's own; --_lc-* is the kit's private):\n#{problems.join("\n")}"
      end
    end
  end
end
