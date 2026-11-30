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
    # fails on each the kit's contract doesn't list. allow: names the app's own that share the prefix.
    module ContractAssertions
      SOURCES = "app/**/*.{erb,rb,css,js,haml,slim}"

      def assert_lc_contract(root:, allow: [])
        contract = Contract.to_h
        known = contract.values_at(:classes, :utilities, :variants, :controllers, :variables, :attributes, :events).flatten.to_set + allow
        unknown = Dir[File.join(root, SOURCES)].reject { |path| path.include?("/assets/builds/") }.sort.flat_map do |path|
          # In a stylesheet a colon starts a pseudo-class; elsewhere it may name an event.
          event = path.end_with?(".css") ? "" : "(?::[a-z]+(?:-[a-z]+)*)?"
          File.readlines(path).each_with_index.flat_map do |line, index|
            line.scan(/(?<![\w-])(--lc-[a-z][\w-]*\w(?:-\*)?|data-lc-[a-z][\w-]*\w|lc-[a-z][\w-]*\w#{event})/).flatten.filter_map do |name|
              base, action = name.split(":")
              # "lc-menu:choose" is an event; "lc-enabled:hover" a variant; "lc-dialog:open" both known.
              next if known.include?(name) || (action && contract[:variants].include?(base))
              next if name.start_with?("--lc-") && Contract.variable?(name)
              next if name.start_with?("data-lc-") && Contract.wiring?(name)

              "#{path.delete_prefix("#{root}/")}:#{index + 1}: #{name}"
            end
          end
        end
        assert unknown.empty?, "Not in lostcoords-ui #{Lostcoords::Ui::VERSION}'s contract (see CHANGELOG.md for what replaced it, or pass allow: for the app's own):\n#{unknown.uniq.join("\n")}"
      end
    end
  end
end
