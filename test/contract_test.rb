require "test_helper"
require "lostcoords/ui/test/contract_assertions"

module Lostcoords::Ui
  class ContractTest < ActiveSupport::TestCase
    include Test::ContractAssertions

    # The components' declarations are the contract, so the source must use what they list and
    # nothing else. A new class, slot, variable or event needs its name in its component's
    # declaration, and that line's diff is the change to say in CHANGELOG.md.
    test "the source uses exactly the names the components declare" do
      (Component::KINDS - %i[actions]).each do |kind|
        found = Source.public_send(kind)
        declared = Contract.public_send(kind)
        # A family declared as --lc-snap-sheet-* covers --lc-snap-sheet-peek.
        undeclared = kind == :variables ? found.reject { Contract.variable?(it) } : found - declared
        assert_equal [], undeclared, "#{kind} the source uses that no component declares"
        assert_equal [], declared - found, "#{kind} a component declares that the source never uses"
      end
    end

    test "the commands are the npm package's" do
      bin = JSON.parse(File.read(Engine.root.join("packages/ui/package.json"))).fetch("bin").keys.sort
      assert_equal bin, Contract::COMMANDS
    end

    # Each event's detail keys, bubbling and cancelling are in test/unit/events.test.js, held to the source.
    test "every event is published with what it carries, and only the lazy connect events are internal" do
      details = Contract.to_h.fetch(:event_details)
      assert_equal Contract.events, details.keys
      assert_equal 54, details.size
      details.each do |name, event|
        assert_equal %i[bubbles cancelable detail doc internal], event.keys.sort, name
        assert event[:doc].present?, "#{name} has no description"
      end
      assert_equal %w[lc-emoji-picker:connect lc-search:connect], details.select { |_, event| event[:internal] }.keys.sort
      assert_equal %w[files], details.dig("lc-file-drop:change", :detail).keys
      assert_equal [ false, false ], details.fetch("lc-toast-region:toggle").values_at(:bubbles, :cancelable)
    end

    # An action is published for an element of the app's to call, so the source can't show it in use;
    # its controller must define it.
    test "each published action is a method of its controller" do
      Contract.actions.each do |action|
        identifier, method = action.split("#")
        file = Engine.root.join("packages/ui/js/controllers/#{identifier.tr("-", "_")}_controller.js")
        assert file.exist?, "#{action}: no controller #{identifier}"
        assert_match(/^  #{method}\(/, File.read(file), "#{action}: #{identifier} defines no #{method}()")
      end
    end

    test "every class Ruby and JavaScript emit has a rule" do
      sources = Dir[Engine.root.join("{app/helpers,app/views,lib,packages/ui/js}/**/*.{rb,erb,js}")].map { |path| Source.code(File.read(path)) }.join("\n")
      emitted = sources.scan(/(?<![\w-])(lc-[a-z][a-z0-9-]*[a-z0-9])(?![\w#:(-])/).flatten.uniq
      emitted -= Contract.controllers + Contract.slots + Contract.events.map { |event| event.split(":").first } + Contract.ids + %w[lc-search lc-toast-live-polite lc-toast-live-assertive lc-catalog-picker lc-visual-diff lc-check]
      unstyled = emitted.reject { |name| (Contract.classes + Contract.utilities).any? { |known| known == name || known.start_with?("#{name}--") } }

      assert_equal [], unstyled.sort
    end

    # An app imports these by name, from the path the engine's importmap pins.
    test "each JavaScript name the contract lists is what its module exports" do
      Contract.javascript.each do |path, names|
        if path.start_with?("@lostcoords/ui/jsx")
          source = Engine.root.join("packages/ui/jsx/index.ts").read
          assert_equal [], names.reject { source.match?(/\b#{it}\b/) }, "names #{path} doesn't export"
          next
        end
        file = Engine.root.join("packages/ui/js", path == "lostcoords/ui" ? "index.js" : "#{path.delete_prefix("lostcoords/ui/")}.js")
        assert file.exist?, "#{path} is no module of the kit's"
        assert_equal [], names - Source.exports(File.read(file)), "names #{path} doesn't export"
      end
    end

    test "a module's exports are names bin/contract-check holds to, and an older contract has none" do
      assert_includes Contract.names["javascript"], "host from lostcoords/ui/helpers/host"
      assert_includes Contract.names(JSON.parse(Contract.to_json))["javascript"], "started from lostcoords/ui"
      assert_equal [], Contract.names("classes" => %w[lc-button])["javascript"]
    end

    # A controller reads the kit's requests through these, and its views have them too.
    test "each request method the contract lists is every controller's and a view helper" do
      controller = ApplicationController.new
      Contract.requests.each do |name|
        assert controller.respond_to?(name, true), "controllers have no #{name}"
        assert controller.view_context.respond_to?(name), "views have no #{name}"
      end
      assert_includes Contract.names(JSON.parse(Contract.to_json))["requests"], "lc_infinite_scroll_page?"
      assert_equal [], Contract.names("classes" => %w[lc-button])["requests"]
    end

    test "the docs app uses only what the kit publishes" do
      with_allow(DOCS_OWN.to_h { |name| [ "contract:#{name}", "the docs' own name" ] }) { assert_lc_contract(root: Rails.root) }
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

      # A root's slot is written in its component's table (root: in spec/components), the rest in code.
      def slots
        (Component.all.flat_map { |component| component.marks.filter_map { it["slot"] } } + ruby.scan(/slot: "([a-z][\w-]*)"/) + css.scan(/\[data-slot[~^]?="?([a-z][\w-]*)"?\]/) + javascript.scan(/\[data-slot[~^]?="?([a-z][\w-]*)"?\]/)).flatten.uniq.sort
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

      # The fixed ids of the dialogs the kit renders once, which its Ruby and JavaScript name as ID.
      def ids = (ruby + javascript + typescript).scan(/\b[A-Z_]*ID = "(lc-[a-z][\w-]*)"/).flatten.uniq.sort

      def controllers = controller_files.map { |path| File.basename(path, "_controller.js").tr("_", "-") }.sort

      # "lc-menu:choose", a FloatingPanel's before-open, open and close, those of each kind of panel
      # helpers/panels runs (its IDENTIFIERS), and the document-wide "lc:" ones.
      def events
        own = controller_files.flat_map do |path|
          identifier = File.basename(path, "_controller.js").tr("_", "-")
          source = File.read(path)
          names = source.scan(/this\.dispatch\("([\w-]+)"/).flatten + (source.match?(/extends [\w(]*FloatingPanel\b/) ? %w[before-open open close] : [])
          names.map { |name| "#{identifier}:#{name}" }
        end
        panels = File.read(Engine.root.join("packages/ui/js/helpers/panels.js"))[/^const IDENTIFIERS = \[([^\]]*)\]/, 1].scan(/"([\w-]+)"/).flatten
        floating = %w[before-open open close].flat_map { |name| panels.map { |identifier| "#{identifier}:#{name}" } }
        (own + floating + javascript.scan(/"(lc(?:-[a-z-]+)?:[a-z-]+)"/).flatten).uniq.sort
      end

      # The names a module exports: its declarations and its export lists, `a as b` as b.
      def exports(source)
        declared = source.scan(/^export (?:async )?(?:function\*?|class|const|let|var) (\w+)/).flatten
        listed = source.scan(/^export \{([^}]*)\}/).flatten.flat_map { |list| list.split(",").map { |name| name.split(/\s+as\s+/).last.strip } }
        (declared + listed).reject(&:empty?)
      end

      # Ruby without the components' declared lists, so a declaration never counts as a use.
      def code(source) = source.gsub(/%w\[[^\]]*\]/m, "%w[]")

      private
        def controller_files = Dir[Engine.root.join("packages/ui/js/controllers/*_controller.js")]
        def read(pattern) = Dir[Engine.root.join(pattern)].sort.map { |path| File.read(path) }.join("\n")
        def css = @css ||= read("{app/assets/tailwind,packages/ui/css}/**/*.css").gsub(%r{/\*.*?\*/}m, "")
        def javascript = @javascript ||= read("packages/ui/js/**/*.js")
        def typescript = @typescript ||= Dir[Engine.root.join("packages/ui/jsx/**/*.{ts,tsx}")].reject { it.include?(".test.") }.sort.map { File.read(it) }.join("\n")
        def ruby = @ruby ||= code(read("{app/helpers,app/views,lib}/**/*.{rb,erb}"))
    end

    # The docs' own names that share the kit's prefix, and the testing guide's example of an app's own.
    DOCS_OWN = %w[lc-own-thing].freeze
  end
end
