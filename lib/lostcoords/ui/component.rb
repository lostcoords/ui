module Lostcoords::Ui
  # A component's public surface, declared once as data. Its helpers parse their options with it,
  # the docs print its inputs tables from it, and Contract publishes every component's surface.
  #
  #   module Button
  #     extend Component
  #     component helpers: %i[lc_button lc_button_to], classes: %w[lc-button lc-button--sm], slots: %w[button]
  #     option :size, "Height and padding", %i[md sm lg]
  #     flag :block, "Fills the width of its row"
  #     removed :variant, "tone: :destructive", "0.18.0", value: :destructive
  #   end
  #
  #   options, attributes = Button.parse(options)   # options checked and defaulted; the rest are HTML
  module Component
    # values: what the option takes, nil for anything. A value is allowed when one of them === it,
    # so a class such as Numeric allows any number. An option whose default is nil also takes nil,
    # and a flag takes nil for false.
    # A default that responds to call is called each time, for a translated label. A nil given for
    # an option with a default takes the default, as the old `||=` did; allow_nil: keeps it, for an
    # option where nil means "none".
    # only: the helpers that take it, when not every helper of the component does.
    Option = Data.define(:name, :doc, :values, :default, :required, :only, :allow_nil)
    Removed = Data.define(:component, :name, :value, :replacement, :version)
    KINDS = %i[classes utilities variants slots variables attributes controllers events].freeze

    def self.all = @all ||= []

    def self.extended(component)
      all << component
      component.instance_variable_set(:@options, {})
      component.instance_variable_set(:@removals, [])
      component.component
    end

    # The component a helper belongs to.
    def self.for(helper) = all.find { |component| component.helpers.include?(helper.to_sym) }

    # Every component's names of one kind, as Contract publishes them.
    def self.surface(kind) = all.flat_map { |component| component.surface.fetch(kind) }.uniq.sort

    # The CHANGELOG's migration rows for the options a version removed.
    def self.migration_table(version)
      rows = all.flat_map(&:removals).select { |gone| gone.version == version }.map do |gone|
        option = gone.value ? "#{gone.name}: #{gone.value.inspect}" : "#{gone.name}:"
        "| `#{gone.component.helpers.first}(#{option})` | #{gone.replacement.include?('`') ? gone.replacement : "`#{gone.replacement}`"} |"
      end
      [ "| before | after |", "| --- | --- |", *rows ].join("\n")
    end

    attr_reader :helpers, :surface, :options, :removals

    def component(helpers: [ :"lc_#{name.demodulize.underscore}" ], **surface)
      unknown = surface.keys - KINDS
      raise ArgumentError, "Unknown surface: #{unknown.join(', ')}" if unknown.any?

      @helpers = Array(helpers)
      @surface = KINDS.to_h { |kind| [ kind, Array(surface[kind]).map(&:to_s) ] }
    end

    def option(name, doc, values = nil, default: values&.first, required: false, only: nil, allow_nil: false)
      @options[name] = Option.new(name, doc, values, default, required, Array(only), allow_nil)
    end

    def flag(name, doc, only: nil) = option(name, doc, [ false, true ], only: only)

    def removed(name, replacement, version, value: nil)
      @removals << Removed.new(self, name, value, replacement, version)
    end

    def options_for(helper = helpers.first)
      (@options_for ||= {})[helper.to_sym] ||= @options.values.select { |option| option.only.empty? || option.only.include?(helper.to_sym) }
    end

    def values(name) = @options.fetch(name).values

    # [options, attributes]: every option the helper takes, checked or defaulted, and what is left,
    # which goes on the component's root element.
    def parse(given, helper = helpers.first)
      given = refuse_removed!(given.to_h.transform_keys(&:to_sym))
      declared = options_for(helper)
      options = declared.to_h do |option|
        raise ArgumentError, "missing keyword: :#{option.name}" if option.required && !given.key?(option.name)

        value = given[option.name]
        value = option.default.respond_to?(:call) ? option.default.call : option.default if value.nil? && !(option.allow_nil && given.key?(option.name))
        [ option.name, check(option, value) ]
      end
      [ options, given.except(*declared.map(&:name)) ]
    end

    # Raises with the replacement when given holds a removed option; a part's builder calls it too.
    def refuse_removed!(given)
      @removals.each do |gone|
        next unless given.key?(gone.name) && (gone.value.nil? || given[gone.name].to_s == gone.value.to_s)

        raise ArgumentError, "#{gone.name}: #{gone.value.inspect if gone.value}".strip + " was removed in #{gone.version}; use #{gone.replacement}"
      end
      given
    end

    private
      def check(option, value)
        return value if option.values.nil? || (value.nil? && (option.default.nil? || option.allow_nil))
        return value == true if option.values == [ false, true ] && [ true, false, nil ].include?(value)

        [ value, (value.to_sym if value.is_a?(String)) ].compact.each do |candidate|
          return candidate if option.values.any? { |allowed| allowed === candidate }
        end
        raise ArgumentError, "Invalid #{option.name}: #{value.inspect}. Expected one of: #{option.values.map(&:inspect).join(', ')}"
      end
  end
end
