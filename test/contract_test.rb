require "test_helper"
require "lostcoords/ui/test/contract_assertions"

module Lostcoords::Ui
  class ContractTest < ActiveSupport::TestCase
    include Test::ContractAssertions

    PINNED = Engine.root.join("test/contract.json")

    # A change here is a change to what apps hook into: say so in CHANGELOG.md, then run
    # UPDATE_CONTRACT=1 bin/rails test test/contract_test.rb.
    test "the published contract is the pinned one" do
      PINNED.write(Contract.to_json) if ENV["UPDATE_CONTRACT"]
      pinned = JSON.parse(PINNED.read)
      current = JSON.parse(Contract.to_json)

      current.each_key do |kind|
        assert_equal [], current[kind] - pinned[kind], "#{kind} added without updating test/contract.json"
        assert_equal [], pinned[kind] - current[kind], "#{kind} removed: a breaking change, list it in CHANGELOG.md and update test/contract.json"
      end
    end

    test "every class Ruby and JavaScript emit has a rule" do
      sources = Dir[Engine.root.join("{app/helpers,app/views,lib,app/javascript}/**/*.{rb,erb,js}")].map { |path| File.read(path) }.join("\n")
      emitted = sources.scan(/(?<![\w-])(lc-[a-z][a-z0-9-]*[a-z0-9])(?![\w#:(-])/).flatten.uniq
      emitted -= Contract.controllers + Contract.slots + Contract.events.map { |event| event.split(":").first } + %w[lc-confirm lc-search lc-toast-live-polite lc-toast-live-assertive lc-catalog-picker lc-visual-diff]
      unstyled = emitted.reject { |name| (Contract.classes + Contract.utilities).any? { |known| known == name || known.start_with?("#{name}--") } }

      assert_equal [], unstyled.sort
    end

    test "the docs app uses only what the kit publishes" do
      assert_lc_contract(root: Rails.root, allow: DOCS_OWN)
    end

    # The docs' own names that share the kit's prefix.
    DOCS_OWN = %w[lc-code-block lc-code-block-copy lc-docs-shell lc-docs-shell__sidebar lc-scroll-keeper --lc-code-block-padding --lc-code-block-lines].freeze
  end
end
