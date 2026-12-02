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

    # The components' declarations are the contract, so the source must use what they list and
    # nothing else: a new slot, variable or event needs its line in its component's declaration.
    test "the source uses exactly the names the components declare" do
      Component::KINDS.each do |kind|
        found = Source.public_send(kind)
        declared = Contract.public_send(kind)
        assert_equal [], found - declared, "#{kind} the source uses that no component declares"
        assert_equal [], declared - found, "#{kind} a component declares that the source never uses"
      end
    end

    test "every class Ruby and JavaScript emit has a rule" do
      sources = Dir[Engine.root.join("{app/helpers,app/views,lib,app/javascript}/**/*.{rb,erb,js}")].map { |path| Source.code(File.read(path)) }.join("\n")
      emitted = sources.scan(/(?<![\w-])(lc-[a-z][a-z0-9-]*[a-z0-9])(?![\w#:(-])/).flatten.uniq
      emitted -= Contract.controllers + Contract.slots + Contract.events.map { |event| event.split(":").first } + %w[lc-confirm lc-search lc-toast-live-polite lc-toast-live-assertive lc-catalog-picker lc-visual-diff]
      unstyled = emitted.reject { |name| (Contract.classes + Contract.utilities).any? { |known| known == name || known.start_with?("#{name}--") } }

      assert_equal [], unstyled.sort
    end

    test "the docs app uses only what the kit publishes" do
      assert_lc_contract(root: Rails.root, allow: DOCS_OWN)
    end

    # The public names the kit's source uses, read from the stylesheets, scripts and Ruby.
    module Source
      extend self

      # Classes that mark an element and carry no rule of their own.
      HOOKS = %w[lc-icon].freeze

      # Every lc-* class with a rule. A layer such as components.lc-context is no class.
      def classes = (css.scan(/(?<!components)\.(lc-[a-z][\w-]*)/).flatten + HOOKS).uniq.sort - utilities
      def utilities = css.scan(/@utility (lc-[\w-]+)/).flatten.uniq.sort
      def variants = css.scan(/@custom-variant (lc-[\w-]+)/).flatten.uniq.sort

      def slots
        (ruby.scan(/slot: "([a-z][\w-]*)"/) + css.scan(/\[data-slot[~^]?="?([a-z][\w-]*)"?\]/) + javascript.scan(/\[data-slot[~^]?="?([a-z][\w-]*)"?\]/)).flatten.uniq.sort
      end

      # A family of variables, named in code with ${…} or in prose with <…> after the stem, is the
      # stem with -* on the end. The kit's own working values are --_lc-* and none of an app's business.
      def variables
        (css + javascript + ruby).scan(/(?<![\w-])(--lc-[a-z][\w-]*[\w])(-\$\{|-<)?/).map { |name, family| family ? "#{name}-*" : name }.uniq.sort
      end

      # data-lc-* attributes that are state or hooks, not a controller's targets and values.
      def attributes
        dataset = javascript.scan(/dataset\.(lc[A-Z]\w*)/).flatten.map { |name| "data-#{name.gsub(/([A-Z])/) { "-#{$1.downcase}" }}" }
        found = (css + javascript + ruby).scan(/(?<![\w-])(data-lc-[a-z][\w-]*[\w])/).flatten + ruby.scan(/(?<![\w"])(lc_[a-z_]+): /).flatten.map { |name| "data-#{name.tr('_', '-')}" } + dataset
        found.uniq.reject { |name| Contract.wiring?(name) }.sort
      end

      def controllers = controller_files.map { |path| File.basename(path, "_controller.js").tr("_", "-") }.sort

      # "lc-menu:choose", a FloatingPanel's before-open, open and close, and the document-wide "lc:" ones.
      def events
        own = controller_files.flat_map do |path|
          identifier = File.basename(path, "_controller.js").tr("_", "-")
          source = File.read(path)
          names = source.scan(/this\.dispatch\("([\w-]+)"/).flatten + (source.include?("extends FloatingPanel") ? %w[before-open open close] : [])
          names.map { |name| "#{identifier}:#{name}" }
        end
        (own + javascript.scan(/"(lc(?:-[a-z-]+)?:[a-z-]+)"/).flatten).uniq.sort
      end

      # Ruby without the components' declared lists, so a declaration never counts as a use.
      def code(source) = source.gsub(/%w\[[^\]]*\]/m, "%w[]")

      private
        def controller_files = Dir[Engine.root.join("app/javascript/lostcoords/ui/controllers/*_controller.js")]
        def read(pattern) = Dir[Engine.root.join(pattern)].sort.map { |path| File.read(path) }.join("\n")
        def css = @css ||= read("app/assets/tailwind/**/*.css").gsub(%r{/\*.*?\*/}m, "")
        def javascript = @javascript ||= read("app/javascript/**/*.js")
        def ruby = @ruby ||= code(read("{app/helpers,app/views,lib}/**/*.{rb,erb}"))
    end

    # The docs' own names that share the kit's prefix.
    DOCS_OWN = %w[lc-code-block lc-code-block-copy lc-docs-shell lc-docs-shell__sidebar lc-scroll-keeper --lc-code-block-padding --lc-code-block-lines].freeze
  end
end
