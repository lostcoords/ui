module Lostcoords::Ui
  # A component's public surface, declared once as data. Its helpers parse their options with it,
  # the docs print its inputs tables from it, and Contract publishes every component's surface.
  #
  #   module Button
  #     extend Component   # reads spec/components/button.yml (lib/lostcoords/ui/spec.rb)
  #   end
  #
  #   options, attributes = Button.parse(options)   # options checked and defaulted; the rest are HTML
  #
  # The rest go on the element its helpers declare, and each must be an attribute of it (Html): a
  # global one, the element's own, data:, aria: or a name with a hyphen. Any other keyword raises,
  # naming the option it was likely meant to be:
  #
  #   element :button                                    # lc_button's leftovers land on its <button>
  #   element :a, only: :lc_button_link_to
  #   element :button, via: :button_to, only: :lc_button_to   # button_to's method: and params: too
  #   element :fieldset, via: :lc_fieldset                # lc_fieldset's options too
  #   element :div, option: :as                          # or on the element as: names
  #
  # An interactive component also declares how a keyboard works it and what it tells assistive
  # technology, which the docs print as its Keyboard and ARIA tables and api.json publishes:
  #
  #   pattern "tabs"                                 # the WAI-ARIA APG pattern it follows
  #   key %w[ArrowLeft ArrowRight], "Selects the previous or next tab"
  #   aria "role=tablist", "The row of tabs, named by label:"
  #
  # And every event it dispatches, with the keys of its detail, whether it bubbles and whether a
  # listener can cancel it (the kit acts on preventDefault only where cancelable is true):
  #
  #   event "lc-tabs:change", "A tab is selected", detail: { value: "The tab's data-value" }
  #   event "lc-sheet:exit", "The sheet has left", bubbles: false
  #   event "lc-search:connect", "The search is ready", internal: true   # the kit's own, not for apps
  module Component
    # values: what the option takes, nil for anything. A value is allowed when one of them === it,
    # so a class such as Numeric allows any number. An option whose default is nil also takes nil,
    # and a flag takes nil for false.
    # A default that responds to call is called each time, for a translated label. A nil given for
    # an option with a default takes the default, as the old `||=` did; allow_nil: keeps it, for an
    # option where nil means "none".
    # only: the helpers that take it, when not every helper of the component does, or the part of
    # its builder that does: `only: :link` is nav.link's, parsed with NavList.parse(options, :link).
    Option = Data.define(:name, :doc, :values, :default, :required, :only, :allow_nil) do
      def flag? = values == [ false, true ]
    end
    Argument = Data.define(:name, :doc, :only)
    # tags: the elements a helper's leftover keywords land on (more than one when an option picks,
    # as href: makes a link); option: an option naming the element instead, such as as:; via: the
    # helpers they pass through, whose own options they may hold: Rails' (Html::VIA) or the kit's,
    # which parses them again.
    Element = Data.define(:tags, :option, :via, :only)
    Removed = Data.define(:name, :value, :instead, :version)
    # keys: each a key as Playwright names it ("ArrowDown", "Shift+Tab", "Space", "?"), or :letter
    # for typing a letter; any of them does what action says.
    Key = Data.define(:keys, :action)
    # name: a role ("role=tablist"), an ARIA attribute ("aria-selected") or a native element
    # ("<dialog>"), and what it is on and says.
    Aria = Data.define(:name, :doc)
    # detail: each key of event.detail and what it holds. internal: the kit's own hook, published so
    # the contract holds the name, but not for an app to listen for.
    Event = Data.define(:name, :doc, :detail, :bubbles, :cancelable, :internal) do
      def to_h = { name: name, doc: doc, detail: detail.transform_keys(&:to_s), bubbles: bubbles, cancelable: cancelable, internal: internal }
    end
    Pattern = Data.define(:slug, :title) do
      def url = "https://www.w3.org/WAI/ARIA/apg/patterns/#{slug}/"
    end
    KINDS = %i[classes utilities variants slots variables attributes controllers events ids actions].freeze

    def self.all = @all ||= []

    # The kit's component of that name, such as "badge".
    def self.named(name)
      all.find { it.name.start_with?("Lostcoords::Ui::") && !it.name.start_with?("Lostcoords::Ui::Ejected::") && it.name.demodulize.underscore == name.to_s } or raise(ArgumentError, "No component #{name}")
    end

    def self.extended(component)
      all << component
      component.reset
      Spec.apply(component, Spec.read(component.name)) if Spec.exist?(component.name)
    end

    # The component a helper belongs to: the app's ejected copy where there is one (it registers
    # after the kit's), so ViewCheck and the reference read the options the helper really takes.
    def self.for(helper) = all.reverse_each.find { |component| component.helpers.include?(helper.to_sym) }

    # Every component's names of one kind, as Contract publishes them.
    def self.surface(kind) = all.flat_map { |component| component.surface.fetch(kind) }.uniq.sort

    # Every declared event, by name, with its detail keys, bubbling and cancelling, as Contract
    # publishes them. An ejected copy's declaration of the same event replaces the kit's.
    def self.event_details
      all.flat_map(&:events).to_h { [ it.name, it.to_h.except(:name) ] }.sort.to_h
    end

    # What it needs besides HTML: "markup" for nothing (every renderer gets it from the cases), nil for a controller or script.
    attr_accessor :needs
    # "required" for a component with a controller whose markup the cases hold every renderer to (markup-only ones always are).
    attr_accessor :cases

    # The renderers that write its markup: rails and typescript, unless the file lists fewer (a Turbo-only frame has no TypeScript).
    attr_writer :renderers

    def renderers = @renderers || %w[rails typescript]

    def cases_required? = needs == "markup" || cases == "required"
    attr_reader :helpers, :options, :arguments, :removals, :keyboard, :elements, :events

    # The root element's class and data-slot, the modifier classes its options add, the elements inside it
    # that carry their own class, slot or attributes option, and the names a helper derives from its
    # options and passes to the modifiers (spec/components' root:, modifiers:, pieces: and derived:, read
    # by lc_root and lc_piece; TypeScript reads the same rows).
    attr_accessor :root, :modifiers, :pieces, :derived

    # The root's table row and each piece's: the elements whose class and slot the table writes.
    def marks = [ root, *pieces.values ].compact

    # Every name the component publishes, by kind; its events are the ones it declares with event.
    def surface = @surface.merge(events: @events.map(&:name).sort)

    # Starts the declarations over, as extend does before it reads the component's file.
    def reset
      @options, @arguments, @removals, @keyboard, @aria, @elements, @events = Array.new(7) { [] }
      @pattern = @options_for = @element_for = @needs = @cases = @renderers = @root = nil
      @modifiers = []
      @pieces = {}
      @derived = []
      component
    end

    def component(helpers: [ :"lc_#{name.demodulize.underscore}" ], **surface)
      unknown = surface.keys - KINDS
      raise ArgumentError, "Unknown surface: #{unknown.join(', ')}" if unknown.any?
      raise ArgumentError, "Declare events with event, one line each" if surface.key?(:events)

      @helpers = Array(helpers)
      @surface = KINDS.to_h { |kind| [ kind, Array(surface[kind]).map(&:to_s) ] }
    end

    def option(name, doc, values = nil, default: values&.first, required: false, only: nil, allow_nil: false)
      @options << Option.new(name, doc, values, default, required, Array(only), allow_nil)
    end

    def flag(name, doc, only: nil) = option(name, doc, [ false, true ], only: only)

    # A positional argument or the block of its helpers, which Ruby's own signature takes: this is
    # its line of docs. Named attributes, it describes the rest when that isn't the root's HTML.
    def argument(name, doc, only: nil)
      @arguments << Argument.new(name, doc, Array(only))
    end

    # instead: the rest of the error, as in "use size: :sm" or "tabs are horizontal".
    def removed(name, instead, version, value: nil)
      @removals << Removed.new(name, value, instead, version)
    end

    # Where class: and the keywords no option takes land: tags, by name, as Html lists them.
    def element(*tags, option: nil, via: nil, only: nil)
      unknown = tags.map(&:to_s) - Html::ELEMENTS.keys
      raise ArgumentError, "Unknown element: #{unknown.join(', ')}; add it to Html::ELEMENTS" if unknown.any?
      via = Array(via).map(&:to_s)
      unknown = via.reject { Html::VIA.key?(it) || it.start_with?("lc_") }
      raise ArgumentError, "Unknown via: #{unknown.join(', ')}; add it to Html::VIA or name an lc_ helper" if unknown.any?

      @elements << Element.new(tags.map(&:to_s), option, via, Array(only))
    end

    # The element a helper or part declares, its declarations for it merged; nil for one that declares none.
    def element_for(taker = helpers.first)
      (@element_for ||= {}).fetch(taker.to_sym) do |key|
        found = @elements.select { |element| takes?(element, key) }
        @element_for[key] = (Element.new(found.flat_map(&:tags).uniq, found.filter_map(&:option).first, found.flat_map(&:via).uniq, []) if found.any?)
      end
    end

    # The modifiers the options add to the root's class, in the order the rows are written. A row names
    # an option and, as it needs, omit: (the value that adds nothing), when: (the only value that adds
    # one), prefix: and name: (what the class is called instead of the value). A flag adds its option's name.
    # A row names an option or a derived: name the helper passes in options, and on: the piece it is for (none: the root).
    def modifier_names(options, on = nil)
      modifiers.filter_map do |row|
        next unless row["on"]&.to_sym == on

        value = options[row.fetch("option").to_sym]
        next if value.nil? || value == false || value.to_s.empty?
        next if row.key?("omit") && value.to_s == row["omit"].to_s
        next if row.key?("when") && value.to_s != row["when"].to_s
        next if row["same_as"] && value.to_s == options[row["same_as"].to_sym].to_s

        name = row["name"] || (value == true ? row["option"] : value)
        row["prefix"] ? "#{row['prefix']}-#{name}" : name
      end
    end

    # The tag the root is written as: the one the as: option names, else the element's first.
    def root_tag(options)
      element = elements.find { it.only.empty? } or raise ArgumentError, "#{name} declares no element"
      (element.option && options[element.option]) || element.tags.first
    end

    # The WAI-ARIA Authoring Practices pattern the component follows, by the slug of its page.
    def pattern(slug = nil, title = slug&.tr("-", " ")&.capitalize)
      return @pattern unless slug

      @pattern = Pattern.new(slug, title)
    end

    def key(keys, action)
      @keyboard << Key.new(Array(keys), action)
    end

    # An event the component dispatches (name: "lc-<component>:<what>"), and the keys of its detail.
    def event(name, doc, detail: {}, bubbles: true, cancelable: false, internal: false)
      raise ArgumentError, "#{name} is declared twice" if @events.any? { it.name == name }
      raise ArgumentError, "#{name} is not lc-<name>:<what> or lc:<what>" unless name.match?(/\Alc(?:-[a-z]+)*:[a-z]+(?:-[a-z]+)*\z/)

      @events << Event.new(name, doc, detail, bubbles, cancelable, internal)
    end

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
    # which goes on the element it declares. A leftover that is no attribute of that element raises.
    def parse(given, taker = helpers.first)
      given = refuse_removed!(given.to_h.transform_keys(&:to_sym))
      declared = options_for(taker)
      options = declared.to_h do |option|
        raise ArgumentError, "missing keyword: :#{option.name}" if option.required && !given.key?(option.name)

        value = given[option.name]
        value = option.default.respond_to?(:call) ? option.default.call : option.default if value.nil? && !(option.allow_nil && given.key?(option.name))
        [ option.name, check(option, value, taker) ]
      end
      rest = refuse_unknown!(given.except(*declared.map(&:name)), options, taker)
      warn_wrapped_data(taker, options, rest)
      [ options, rest ]
    end

    # The elements a form control's keywords may be given beside: what its data: lands on is the
    # wrapper around the control, and only input_attributes: reaches the control itself.
    CONTROLS = %w[input select textarea].freeze
    # Options that put a wrapper around a lone <input>: lc_input's icon:, leading:, trailing: and format:.
    WRAPPING = %i[icon leading trailing format].freeze

    # The tag of the wrapper a helper's data: lands on instead of its control, or nil when data: reaches
    # the control (or the helper has no control). Read from its declarations: an input_attributes: option,
    # an element that is the control, and for a lone <input> the options that wrap it, as given.
    def wrapper(taker, given = [])
      return unless options_for(taker).any? { it.name == :input_attributes }

      tags = element_for(taker)&.tags or return
      controls = tags & CONTROLS
      return if controls.empty?

      (tags - controls).first || ("span" if (WRAPPING & given & options_for(taker).map(&:name)).any?)
    end

    # The Stimulus targets and actions in a control's data:, which bind to the wrapper that holds
    # them: the keys of data: and of written-out data-* attributes. A controller on the same wrapper
    # owns its action, so only the targets of that wrapper are the control's.
    def wrapped_data(keys)
      names = keys.map { it.to_s.delete_prefix("data-").tr("-", "_") }
      names.reject { |name| name == "action" && names.include?("controller") }.select { it == "action" || it.end_with?("_target") }
    end

    # The helper's or part's surface as plain data, for api.json: its options and removed options,
    # each sorted by name, and the element its other keywords land on.
    def reference(taker = helpers.first)
      element = element_for(taker)
      {
        element: element && { tags: element.tags, option: element.option&.to_s, via: element.via },
        options: options_for(taker).sort_by { it.name.to_s }.map { |option| option_reference(option) },
        removed: @removals.sort_by { [ it.name.to_s, it.value.to_s ] }.map { |gone| retired_reference(gone).merge(removed_in: gone.version) }
      }
    end

    # Whether key, a keyword no option of taker's takes, may go on its element (one of tags): an
    # attribute of it, or an option of a helper the rest pass through, Rails' (button_to's method:)
    # or the kit's own (lc_rating's rest are lc_fieldset's hint: and error:).
    def attribute?(key, taker, tags = element_for(taker).tags)
      via = element_for(taker).via
      Html.attribute?(key, tags, via) || via.grep(/\Alc_/).any? do |helper|
        inner = Component.for(helper)
        inner.options_for(helper).any? { it.name == key } || inner.attribute?(key, helper)
      end
    end

    # Raises with what to write instead when given holds a removed option.
    def refuse_removed!(given)
      @removals.each do |gone|
        raise ArgumentError, "#{written(gone)} was removed in #{gone.version}; #{gone.instead}" if given?(gone, given)
      end
      given
    end

    private
      # Logs, outside production and once per message, a target or action in data: on a control whose
      # data: lands on its wrapper: it binds to the span, not to the control.
      def warn_wrapped_data(taker, options, rest)
        return if Lostcoords::Ui.quiet? || rest.empty?

        data = rest[:data].is_a?(Hash) ? rest[:data].keys : []
        found = wrapped_data(data + rest.keys.select { it.to_s.start_with?("data-") })
        return if found.empty? || !(tag = wrapper(taker, options.compact_blank.keys))

        Lostcoords::Ui.misuse("#{taker} puts data: { #{found.join(', ')} } on its <#{tag}>, not on the control; pass it in input_attributes: { data: { … } }")
      end

      def given?(retired, given) = given.key?(retired.name) && (retired.value.nil? || given[retired.name].to_s == retired.value.to_s)

      def written(retired) = "#{retired.name}: #{retired.value.inspect if retired.value}".strip

      # What every helper takes, or what one helper or part does.
      def takes?(declared, taker) = declared.only.include?(taker) || (declared.only.empty? && helpers.include?(taker))

      def check(option, value, taker)
        return value if option.values.nil? || (value.nil? && (option.default.nil? || option.allow_nil))
        return value == true if option.flag? && [ true, false, nil ].include?(value)

        [ value, (value.to_sym if value.is_a?(String)), (value.map(&:to_sym) if value.is_a?(Array) && value.all?(String)) ].compact.each do |candidate|
          return candidate if option.values.any? { |allowed| allowed === candidate }
        end
        raise ArgumentError, "Invalid #{option.name}: #{value.inspect} for #{called(taker)}. Expected one of: #{option.values.map(&:inspect).join(', ')}"
      end

      # The keywords no option took, each an attribute of the element they land on, or it raises.
      def refuse_unknown!(rest, options, taker)
        element = element_for(taker) or raise ArgumentError, "#{called(taker)} declares no element; add `element :tag, only: :#{taker}` to #{name}"
        tags = element.tags | [ (options[element.option]&.to_s if element.option) ].compact
        rest.each_key do |key|
          raise ArgumentError, unknown_message(key, rest[key], taker, tags) unless attribute?(key, taker, tags)
        end
        rest
      end

      def unknown_message(key, value, taker, tags)
        owners = (helpers - [ taker.to_sym ]).select { |helper| options_for(helper).any? { it.name == key } }
        return "#{called(taker)} has no #{key}: option; #{owners.join(' and ')} #{owners.one? ? 'takes' : 'take'} it" if owners.any?

        meant = suggestions(key, value, taker)
        return "#{called(taker)} has no #{key}: option; did you mean #{meant.join(' or ')}?" if meant.any?

        parts = options_for(taker).map(&:name).grep(/_attributes\z/).map { "#{it}:" }
        "#{called(taker)} has no #{key}: option, and #{key} is no attribute of #{tags.map { "<#{it}>" }.join(' or ')}; pass it as data: or aria:#{", or in #{parts.join(' or ')}" if parts.any?}"
      end

      # The declared options key likely meant: a part's attributes (bar: { } for bar_attributes:),
      # one whose values hold the value given (variant: :primary on a badge is tone: :primary), one
      # of the same vocabulary (active: for pressed:), the ARIA state of that name (pressed: on a
      # button is aria: { pressed: }), or one spelled close to it.
      def suggestions(key, value, taker)
        declared = options_for(taker)
        part = declared.find { it.name == :"#{key}_attributes" }
        return [ "#{part.name}:" ] if part && value.is_a?(Hash)
        if value.is_a?(Symbol) || value.is_a?(String)
          by_value = declared.select { |option| option.values && !option.flag? && option.values.include?(value.to_sym) }
          return by_value.map { "#{it.name}: #{value.to_sym.inspect}" } if by_value.any?
        end
        names = declared.map(&:name)
        synonyms = Html::VOCABULARY.select { it.include?(key) }.flatten & names
        return synonyms.map { "#{it}:" } if synonyms.any?
        return [ "aria: { #{key}: #{value.inspect} }" ] if Html::ARIA.include?(key.to_s)

        DidYouMean::SpellChecker.new(dictionary: names).correct(key).map { "#{it}:" }
      end

      # How an error names what was called: lc_button, or a part as lc_nav_list's link.
      def called(taker) = helpers.include?(taker.to_sym) ? taker.to_s : "#{helpers.first}'s #{taker}"

      def option_reference(option)
        {
          name: option.name.to_s, doc: option.doc, flag: option.flag?, required: option.required,
          default: (Html.plain(option.default.respond_to?(:call) ? I18n.with_locale(:en) { option.default.call } : option.default) unless option.required),
          values: (option.values.map { Html.plain(it) } unless option.values.nil? || option.flag?),
          only: option.only.map(&:to_s).sort
        }
      end

      def retired_reference(retired) = { name: retired.name.to_s, value: Html.plain(retired.value), instead: retired.instead }

    # The HTML attributes a keyword no option takes may be: the global ones (the HTML standard's,
    # ARIA's role and the event handlers), those of the elements the kit renders, data: and aria:
    # hashes, and any name with a hyphen, a custom attribute or data-*/aria-* written out.
    module Html
      GLOBAL = %w[
        accesskey autocapitalize autocorrect autofocus class contenteditable dir draggable enterkeyhint exportparts hidden id inert
        inputmode is itemid itemprop itemref itemscope itemtype lang nonce part popover role slot spellcheck style tabindex title
        translate writingsuggestions
      ].freeze
      EVENTS = %w[
        abort afterprint animationcancel animationend animationiteration animationstart auxclick beforeinput beforematch beforeprint
        beforetoggle beforeunload blur cancel canplay canplaythrough change click close command contextlost contextmenu
        contextrestored copy cuechange cut dblclick drag dragend dragenter dragleave dragover dragstart drop durationchange emptied
        ended error focus focusin focusout formdata gotpointercapture hashchange input invalid keydown keypress keyup languagechange
        load loadeddata loadedmetadata loadstart lostpointercapture message messageerror mousedown mouseenter mouseleave mousemove
        mouseout mouseover mouseup offline online pagehide pagereveal pageshow pageswap paste pause play playing pointercancel
        pointerdown pointerenter pointerleave pointermove pointerout pointerover pointerup popstate progress ratechange
        rejectionhandled reset resize scroll scrollend securitypolicyviolation seeked seeking select selectionchange selectstart
        slotchange stalled storage submit suspend timeupdate toggle touchcancel touchend touchmove touchstart transitioncancel
        transitionend transitionrun transitionstart unhandledrejection unload volumechange waiting wheel
      ].map { "on#{it}" }.freeze
      # Each element the kit renders, with its own attributes beyond the global ones.
      ELEMENTS = {
        "a" => %w[download href hreflang ping referrerpolicy rel target type],
        "button" => %w[command commandfor disabled form formaction formenctype formmethod formnovalidate formtarget name popovertarget popovertargetaction type value],
        "details" => %w[name open],
        "dialog" => %w[closedby open],
        "fieldset" => %w[disabled form name],
        "form" => %w[accept-charset action autocomplete enctype method name novalidate rel target],
        "img" => %w[alt crossorigin decoding fetchpriority height ismap loading referrerpolicy sizes src srcset usemap width],
        "input" => %w[
          accept alt autocomplete checked dirname disabled form formaction formenctype formmethod formnovalidate formtarget height list max
          maxlength min minlength multiple name pattern placeholder popovertarget popovertargetaction readonly required size src step type value width
        ],
        "label" => %w[for],
        "li" => %w[value],
        "meta" => %w[charset content http-equiv media name],
        "meter" => %w[high low max min optimum value],
        "ol" => %w[reversed start type],
        "output" => %w[for form name],
        "progress" => %w[max value],
        "script" => %w[async blocking crossorigin defer fetchpriority integrity nomodule referrerpolicy src type],
        "select" => %w[autocomplete disabled form multiple name required size],
        "svg" => %w[fill focusable height preserveaspectratio stroke viewbox width xmlns],
        "td" => %w[colspan headers rowspan],
        "textarea" => %w[autocomplete cols dirname disabled form maxlength minlength name placeholder readonly required rows wrap],
        "th" => %w[abbr colspan headers rowspan scope],
        "time" => %w[datetime],
        "turbo-frame" => %w[autoscroll busy complete disabled loading recurse refresh src target],
        **%w[aside div dl footer h1 h2 h3 h4 h5 h6 header hr kbd main nav p section span summary table ul].to_h { [ it, [] ] }
      }.transform_values { |names| names.to_set.freeze }.freeze
      # The Rails helpers a kit element is rendered through, with the options of theirs it passes on.
      VIA = {
        "button_to" => %w[authenticity_token form_class method params],
        "form_with" => %w[authenticity_token format index local model multipart namespace scope skip_default_ids skip_enforcing_utf8 url]
      }.transform_values { |names| names.to_set.freeze }.freeze
      ANY = (GLOBAL + EVENTS + %w[data aria]).to_set.freeze
      # WAI-ARIA's states and properties, each written aria-<name>.
      ARIA = %w[
        activedescendant atomic autocomplete braillelabel brailleroledescription busy checked colcount colindex colindextext colspan controls
        current describedby description details disabled errormessage expanded flowto haspopup hidden invalid keyshortcuts label labelledby
        level live modal multiline multiselectable orientation owns placeholder posinset pressed readonly relevant required roledescription
        rowcount rowindex rowindextext rowspan selected setsize sort valuemax valuemin valuenow valuetext
      ].to_set.freeze
      # Names that mean one thing, the kit's among them; a keyword of one suggests the helper's
      # option of another.
      VOCABULARY = [
        %i[variant kind look appearance type],
        %i[tone color colour intent status],
        %i[size scale],
        %i[shape rounded round pill circle],
        %i[pressed current selected checked active on toggled],
        %i[busy loading pending],
        %i[block full_width fullwidth wide fluid stretch],
        %i[orientation layout direction vertical horizontal],
        %i[side placement position],
        %i[align alignment justify],
        %i[hint help description subtitle caption detail],
        %i[label text name aria_label],
        %i[dismissible closable],
        %i[icon leading_icon icon_name],
        %i[href url link path to],
        %i[open expanded],
        %i[tooltip tip],
        %i[padding padded inset]
      ].freeze

      # Whether key is an attribute of one of tags, or an option of a Rails helper in via.
      def self.attribute?(key, tags, via = [])
        name = key.to_s.downcase
        name.include?("-") || ANY.include?(name) || tags.any? { ELEMENTS[it]&.include?(name) } || via.any? { VIA[it]&.include?(name) }
      end

      # A value as JSON holds it: a symbol as its name, a class as the kind of value it allows.
      def self.plain(value)
        case value
        when Symbol then value.to_s
        when Class then { type: { "Numeric" => "number", "ActiveSupport::SafeBuffer" => "html" }.fetch(value.name) { value.name.underscore } }
        when Range then { min: value.begin, max: value.end }
        when Hash then value.to_h { |key, inner| [ key.to_s, plain(inner) ] }
        when Array then value.map { plain(it) }
        when nil, true, false, Numeric, String then value
        else value.to_s
        end
      end
    end
  end
end
