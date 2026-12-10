module Lostcoords::Ui
  # A component's public surface, declared once as data. Its helpers parse their options with it,
  # the docs print its inputs tables from it, and Contract publishes every component's surface.
  #
  #   module Button
  #     extend Component
  #     component helpers: %i[lc_button lc_button_to], classes: %w[lc-button lc-button--sm], slots: %w[button]
  #     option :size, "Height and padding", %i[md sm lg]
  #     flag :block, "Fills the width of its row"
  #     removed :variant, "use tone: :destructive", "0.18.0", value: :destructive
  #     deprecated :size, "use size: :sm", "0.23.0", value: :xs   # warns until 0.23.0 removes it
  #   end
  #
  #   options, attributes = Button.parse(options)   # options checked and defaulted; the rest are HTML
  #
  # An interactive component also declares how a keyboard works it and what it tells assistive
  # technology, which the docs print as its Keyboard and ARIA tables and api.json publishes:
  #
  #   pattern "tabs"                                 # the WAI-ARIA APG pattern it follows
  #   key %w[ArrowLeft ArrowRight], "Selects the previous or next tab"
  #   aria "role=tablist", "The row of tabs, named by label:"
  module Component
    # values: what the option takes, nil for anything. A value is allowed when one of them === it,
    # so a class such as Numeric allows any number. An option whose default is nil also takes nil,
    # and a flag takes nil for false.
    # A default that responds to call is called each time, for a translated label. A nil given for
    # an option with a default takes the default, as the old `||=` did; allow_nil: keeps it, for an
    # option where nil means "none".
    # only: the helpers that take it, when not every helper of the component does, or the part of
    # its builder that does: `only: :link` is nav.link's, parsed with NavList.parse(options, :link).
    Option = Data.define(:name, :doc, :values, :default, :required, :only, :allow_nil)
    Argument = Data.define(:name, :doc, :only)
    Removed = Data.define(:name, :value, :instead, :version)
    Deprecated = Data.define(:name, :value, :instead, :version)
    # keys: each a key as Playwright names it ("ArrowDown", "Shift+Tab", "Space", "?"), or :letter
    # for typing a letter; any of them does what action says.
    Key = Data.define(:keys, :action)
    # name: a role ("role=tablist"), an ARIA attribute ("aria-selected") or a native element
    # ("<dialog>"), and what it is on and says.
    Aria = Data.define(:name, :doc)
    Pattern = Data.define(:slug, :title) do
      def url = "https://www.w3.org/WAI/ARIA/apg/patterns/#{slug}/"
    end
    KINDS = %i[classes utilities variants slots variables attributes controllers events].freeze

    def self.all = @all ||= []

    def self.extended(component)
      all << component
      component.instance_variable_set(:@options, [])
      component.instance_variable_set(:@arguments, [])
      component.instance_variable_set(:@removals, [])
      component.instance_variable_set(:@deprecations, [])
      component.instance_variable_set(:@keyboard, [])
      component.instance_variable_set(:@aria, [])
      component.component
    end

    # The component a helper belongs to.
    def self.for(helper) = all.find { |component| component.helpers.include?(helper.to_sym) }

    # Every component's names of one kind, as Contract publishes them.
    def self.surface(kind) = all.flat_map { |component| component.surface.fetch(kind) }.uniq.sort

    # Every deprecated option, as Contract publishes them.
    def self.deprecations
      all.flat_map do |component|
        component.deprecations.map do |old|
          { helpers: component.helpers.map(&:to_s), option: old.name.to_s, value: old.value&.to_s, instead: old.instead, removed_in: old.version }.compact
        end
      end
    end

    attr_reader :helpers, :surface, :options, :deprecations, :keyboard

    def component(helpers: [ :"lc_#{name.demodulize.underscore}" ], **surface)
      unknown = surface.keys - KINDS
      raise ArgumentError, "Unknown surface: #{unknown.join(', ')}" if unknown.any?

      @helpers = Array(helpers)
      @surface = KINDS.to_h { |kind| [ kind, Array(surface[kind]).map(&:to_s) ] }
    end

    def option(name, doc, values = nil, default: values&.first, required: false, only: nil, allow_nil: false)
      @options << Option.new(name, doc, values, default, required, Array(only), allow_nil)
    end

    def flag(name, doc, only: nil) = option(name, doc, [ false, true ], only: only)

    # A positional argument or the block of its helpers, which Ruby's own signature takes: this is
    # its line of docs. Named attributes, it describes the rest when that isn't the root's HTML.
    def argument(name, doc, only: nil) = @arguments << Argument.new(name, doc, Array(only))

    # instead: the rest of the error, as in "use size: :sm" or "tabs are horizontal".
    def removed(name, instead, version, value: nil) = @removals << Removed.new(name, value, instead, version)

    # An option, or one value of it, that still works and warns through Lostcoords::Ui.deprecate,
    # naming version, the release that removes it. Declare the option itself as before.
    def deprecated(name, instead, version, value: nil) = @deprecations << Deprecated.new(name, value, instead, version)

    # The WAI-ARIA Authoring Practices pattern the component follows, by the slug of its page.
    def pattern(slug = nil, title = slug&.tr("-", " ")&.capitalize)
      slug ? @pattern = Pattern.new(slug, title) : @pattern
    end

    def key(keys, action) = @keyboard << Key.new(Array(keys), action)

    # Declares a row with a name, or returns every row.
    def aria(name = nil, doc = nil)
      return @aria unless name

      @aria << Aria.new(name, doc)
    end

    # The keyboard and ARIA tables as data, for api.json; nil for a component that declares none.
    def accessibility
      return if @keyboard.empty? && @aria.empty?

      {
        pattern: (@pattern && { title: @pattern.title, url: @pattern.url }),
        keyboard: @keyboard.map { |row| { keys: row.keys.map(&:to_s), action: row.action } },
        aria: @aria.map(&:to_h)
      }.compact
    end

    def options_for(taker = helpers.first)
      (@options_for ||= {})[taker.to_sym] ||= @options.select { |option| takes?(option, taker.to_sym) }
    end

    def arguments_for(taker = helpers.first) = @arguments.select { |argument| takes?(argument, taker.to_sym) }

    def values(name) = @options.find { |option| option.name == name }.values

    # [options, attributes]: every option the helper takes, checked or defaulted, and what is left,
    # which goes on the component's root element.
    def parse(given, taker = helpers.first)
      given = refuse_removed!(given.to_h.transform_keys(&:to_sym))
      warn_deprecated(given, taker)
      declared = options_for(taker)
      options = declared.to_h do |option|
        raise ArgumentError, "missing keyword: :#{option.name}" if option.required && !given.key?(option.name)

        value = given[option.name]
        value = option.default.respond_to?(:call) ? option.default.call : option.default if value.nil? && !(option.allow_nil && given.key?(option.name))
        [ option.name, check(option, value) ]
      end
      [ options, given.except(*declared.map(&:name)) ]
    end

    # Raises with what to write instead when given holds a removed option.
    def refuse_removed!(given)
      @removals.each do |gone|
        raise ArgumentError, "#{written(gone)} was removed in #{gone.version}; #{gone.instead}" if given?(gone, given)
      end
      given
    end

    private
      def warn_deprecated(given, taker)
        @deprecations.each { |old| Lostcoords::Ui.deprecate("#{taker} #{written(old)}", old.version, old.instead) if given?(old, given) }
      end

      def given?(retired, given) = given.key?(retired.name) && (retired.value.nil? || given[retired.name].to_s == retired.value.to_s)

      def written(retired) = "#{retired.name}: #{retired.value.inspect if retired.value}".strip

      # What every helper takes, or what one helper or part does.
      def takes?(declared, taker) = declared.only.include?(taker) || (declared.only.empty? && helpers.include?(taker))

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
