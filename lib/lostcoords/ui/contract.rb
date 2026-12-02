require "json"

module Lostcoords::Ui
  # What an app may hook into from its own markup, CSS and JavaScript: the kit's classes and
  # utilities, part slots, --lc-* variables, data-lc-* attributes, controllers and events. It is
  # read from the kit's source, pinned by test/contract.json and published at /contract.json, so a
  # change to any of it is a visible diff. An app checks itself against it with
  # assert_lc_contract (lostcoords/ui/test/contract_assertions).
  module Contract
    extend self

    # Classes that mark an element and carry no rule of their own.
    HOOKS = %w[lc-icon].freeze

    def to_h
      { classes: classes, utilities: utilities, variants: variants, slots: slots, variables: variables, attributes: attributes, controllers: controllers, events: events }
    end

    def to_json(*) = JSON.pretty_generate(to_h) + "\n"

    # Every lc-* class with a rule.
    def classes = (css.scan(/\.(lc-[a-z][\w-]*)/).flatten + HOOKS).uniq.sort - utilities

    # The kit's own Tailwind utilities and variants, for a host's class lists.
    def utilities = css.scan(/@utility (lc-[\w-]+)/).flatten.uniq.sort
    def variants = css.scan(/@custom-variant (lc-[\w-]+)/).flatten.uniq.sort

    # The data-slot of every part.
    def slots
      (ruby.scan(/slot: "([a-z][\w-]*)"/) + css.scan(/\[data-slot[~^]?="?([a-z][\w-]*)"?\]/) + javascript.scan(/\[data-slot[~^]?="?([a-z][\w-]*)"?\]/)).flatten.uniq.sort
    end

    # Every --lc-* custom property the stylesheets or controllers set or read: the kit's public
    # ones. A family of them, named in code with ${…} or in prose with <…> after the stem, is listed
    # as the stem with -* on the end. The kit's own working values are --_lc-*, and no app should
    # touch them.
    def variables
      (css + javascript + ruby).scan(/(?<![\w-])(--lc-[a-z][\w-]*[\w])(-\$\{|-<)?/).map { |name, family| family ? "#{name}-*" : name }.uniq.sort
    end

    # Whether a --lc-* name is one the contract lists, by itself or in a family.
    def variable?(name)
      variables.any? { |known| known.end_with?("-*") ? name.start_with?(known.delete_suffix("*")) : known == name }
    end

    # data-lc-* attributes that are state or hooks, not a controller's targets and values.
    def attributes
      dataset = javascript.scan(/dataset\.(lc[A-Z]\w*)/).flatten.map { |name| "data-#{name.gsub(/([A-Z])/) { "-#{$1.downcase}" }}" }
      found = (css + javascript + ruby).scan(/(?<![\w-])(data-lc-[a-z][\w-]*[\w])/).flatten + ruby.scan(/(?<![\w"])(lc_[a-z_]+): /).flatten.map { |name| "data-#{name.tr('_', '-')}" } + dataset
      found.uniq.reject { |name| wiring?(name) }.sort
    end

    def controllers = Dir[root.join("app/javascript/lostcoords/ui/controllers/*_controller.js")].map { |path| File.basename(path, "_controller.js").tr("_", "-") }.sort

    # Events the kit dispatches: "lc-menu:choose", and the document-wide "lc:" ones.
    def events
      own = Dir[root.join("app/javascript/lostcoords/ui/controllers/*_controller.js")].flat_map do |path|
        identifier = File.basename(path, "_controller.js").tr("_", "-")
        File.read(path).scan(/this\.dispatch\("([\w-]+)"/).flatten.map { |name| "#{identifier}:#{name}" }
      end
      panels = Dir[root.join("app/javascript/lostcoords/ui/controllers/*_controller.js")].select { |path| File.read(path).include?("extends FloatingPanel") }
        .flat_map { |path| %w[before-open open close].map { |name| "#{File.basename(path, '_controller.js').tr('_', '-')}:#{name}" } }
      (own + panels + javascript.scan(/"(lc(?:-[a-z-]+)?:[a-z-]+)"/).flatten).uniq.sort
    end

    # Whether a data-lc-* attribute is Stimulus wiring for one of the kit's controllers.
    def wiring?(attribute)
      controllers.any? { |identifier| attribute.match?(/\Adata-#{identifier}-(?:target|outlet|[\w-]+-(?:value|class))\z/) }
    end

    private
      def root = Engine.root
      def read(pattern) = Dir[root.join(pattern)].sort.map { |path| File.read(path) }.join("\n")
      def css = @css ||= read("app/assets/tailwind/**/*.css").gsub(%r{/\*.*?\*/}m, "")
      def javascript = @javascript ||= read("app/javascript/**/*.js")
      def ruby = @ruby ||= read("{app/helpers,app/views,lib}/**/*.{rb,erb}")
  end
end
