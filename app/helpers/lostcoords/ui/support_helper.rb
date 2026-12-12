module Lostcoords::Ui
  # What every component helper is built from: class names, attribute merging, option checks and
  # translations. lc_tw is the one public method, for a host's own class lists.
  module Support
    # Attributes whose values are lists of tokens: a caller's tokens join the component's own.
    TOKEN_LISTS = [ %i[data controller], %i[data action], %i[aria describedby], %i[aria labelledby], %i[aria controls] ].freeze

    # Attributes a caller adds to and never replaces, so nil for one of them means nothing to add.
    ADDITIVE = %i[class data aria style rel].freeze

    # The theme's own scales, so class merging knows text-label is a size and gap-related a gap.
    MERGE_THEME = {
      "text" => %w[display title heading subheading body small label caption eyebrow],
      "spacing" => %w[tight related heading content group inset section page gutter control-sm control-md control-lg icon icon-lg],
      "container" => %w[page reading form],
      "radius" => %w[pill]
    }.freeze
    HAIRLINES = %w[lc-hairline lc-hairline-t lc-hairline-b lc-hairline-s lc-hairline-e].freeze
    FOCUS_RINGS = %w[lc-focus-ring lc-focus-ring-inset].freeze
    OUTLINES = %w[outline-w outline-style outline-color outline-offset].freeze

    # The kit's own text. In a locale the kit does not ship it reads in English, never as a missing key.
    def self.t(key, **options)
      I18n.translate(key, **options, locale: (I18n.exists?(key) ? I18n.locale : :en))
    end

    # One merger for the process. Its cache is thread-safe and keyed by the class string, so a class
    # list merged in one request is a lookup in every later one. Beyond the theme it knows the kit's
    # two layer names, that a hairline is a box-shadow and that a focus ring is an outline.
    def self.merger
      @merger ||= begin
        defaults = TailwindMerge::Config::DEFAULTS
        z = defaults[:class_groups].fetch("z").first.fetch("z")
        groups = defaults[:class_groups].merge("z" => [ { "z" => [ *z, "raised", "sticky" ] } ], "lc-focus-ring" => FOCUS_RINGS)
        HAIRLINES.each { |name| groups[name] = [ name ] }
        conflicts = defaults[:conflicting_class_groups].merge("lc-focus-ring" => OUTLINES)
        conflicts["shadow"] = [ *conflicts["shadow"], *HAIRLINES ]
        HAIRLINES.each { |name| conflicts[name] = [ "shadow" ] }
        OUTLINES.each { |name| conflicts[name] = [ *conflicts[name], "lc-focus-ring" ] }
        TailwindMerge::Merger.new(config: { theme: MERGE_THEME, class_groups: groups, conflicting_class_groups: conflicts, cache_size: 4096 })
      end
    end
  end

  # What belongs to no one component: the theme's tokens, the kit's utilities and variants, the
  # classes and hooks every component shares, the document-wide events and the class merger.
  module Foundations
    extend Component
    component helpers: %i[lc_tw], classes: %w[lc-sr-only],
      utilities: %w[lc-focus-ring lc-focus-ring-inset lc-hairline lc-hairline-b lc-hairline-e lc-hairline-s lc-hairline-sides lc-hairline-t lc-inline-code lc-press lc-press-fill lc-row-press lc-scroll-fade-x lc-selected-fill lc-selected-mark lc-squircle lc-target lc-target-room],
      variants: %w[lc-disabled lc-enabled lc-pending lc-selected lc-slow],
      variables: %w[--lc-duration-enter-sm --lc-duration-exit-sm --lc-duration-feedback --lc-duration-highlight --lc-duration-hover-out --lc-duration-instant --lc-duration-modal-in
        --lc-duration-modal-out --lc-duration-row --lc-duration-sheet --lc-duration-sheet-exit --lc-ease-accelerate --lc-ease-decelerate --lc-ease-out-expo --lc-ease-sheet --lc-ease-spring-subtle
        --lc-ease-standard --lc-field-fill --lc-gray-1 --lc-gray-2 --lc-gray-3 --lc-gray-4 --lc-gray-5 --lc-gray-6 --lc-gray-7 --lc-gray-9 --lc-gray-10 --lc-gray-11 --lc-gray-12
        --lc-hairline --lc-hairline-color --lc-press-scale --lc-row-hover-bg --lc-scrim --lc-scrim-sheet --lc-scrim-soft --lc-scrim-veil
        --lc-shadow --lc-shadow-lg --lc-shadow-sheet --lc-shadow-sm --lc-surface --lc-tile-bg],
      attributes: %w[data-lc-anchor-clip-host data-lc-anchor-clipped data-lc-focus-quiet data-lc-idempotency data-lc-keyboard-open data-lc-page-scrolls data-lc-pending data-lc-scroll-lock data-lc-slow data-lc-stream-disconnected data-lc-timeout data-lc-top-layer-floor],
      controllers: %w[lc-selection]
    event "lc-selection:change", "An option of a select is chosen; its field holds it already", detail: { value: "The chosen value" }
    event "lc:arrive", "A page was restored or a region changed in place, on the document", detail: { target: "The document, or the frame or morphed element", kind: "restore, load, render, morph, frame or stream" }, bubbles: false
    event "lc:leave", "A page or region is about to be replaced or cached, on the document; it may fire more than once", detail: { target: "The document, or the frame or morphed element", kind: "unload, cache, render, frame or morph", incoming: "The page's new body, or a morphed element's new one, when known" }, bubbles: false, cancelable: true
    event "lc:modal-change", "A modal opened or closed anywhere, on the document", bubbles: false
    argument :classes, "Class lists to merge, later ones winning"
  end

  module SupportHelper
    # Merges Tailwind classes for a host's own elements, later classes winning: lc_tw("p-4", extra).
    # The kit never calls it: its elements carry lc-* classes, and a utility beats those by layer.
    def lc_tw(*classes)
      Support.merger.merge(classes.flatten.compact.join(" "))
    end

    private
      # "lc-button lc-button--secondary lc-button--sm": the root class and one class per modifier.
      def lc_class(root, *modifiers)
        [ root, *modifiers.flatten.compact.map { |modifier| "#{root}--#{modifier.to_s.dasherize}" } ].join(" ")
      end

      # A component's attributes with the caller's. The caller's win, except: classes add up (the
      # component's first), token lists such as data-controller and aria-describedby join, and styles
      # join. required: is what the component needs to work, merged last so a caller can't undo it:
      # its controllers and actions join the caller's, and its ARIA relations replace them.
      def lc_attributes(defaults, attributes, required = nil, token_lists: Support::TOKEN_LISTS)
        return lc_attributes(lc_attributes(defaults, attributes), required, token_lists: token_lists.select { |group, _| group == :data }) if required

        defaults = lc_normalize_attributes(defaults)
        # class: nil, as in class: ("on" if on), adds nothing; it never takes the component's own away.
        attributes = lc_normalize_attributes(attributes).reject { |key, value| value.nil? && Support::ADDITIVE.include?(key) }
        merged = defaults.merge(attributes)
        %i[data aria].each do |key|
          merged[key] = defaults[key].merge(attributes[key]) if defaults[key].is_a?(Hash) && attributes[key].is_a?(Hash)
        end
        token_lists.each do |group, key|
          tokens = [ defaults.dig(group, key), attributes.dig(group, key) ]
          merged[group][key] = tokens.join(" ").split.uniq.join(" ") if tokens.all?(&:present?)
        end
        %i[class rel].each do |key|
          merged[key] = class_names(defaults[key], attributes[key]).presence if defaults[key] && attributes[key]
        end
        merged[:style] = [ defaults[:style], attributes[:style] ].map { |style| style.to_s.strip.delete_suffix(";") }.join("; ") if defaults[:style].present? && attributes[:style].present?
        merged
      end

      def lc_normalize_attributes(attributes)
        normalized = attributes.to_h.transform_keys(&:to_sym)
        %i[data aria].each do |prefix|
          values = normalized[prefix]
          values = values.transform_keys { |key| key.to_s.tr("-", "_").to_sym } if values.is_a?(Hash)
          normalized.keys.each do |key|
            next unless key.to_s.start_with?("#{prefix}-")

            values ||= {}
            values[key.to_s.delete_prefix("#{prefix}-").tr("-", "_").to_sym] = normalized.delete(key)
          end
          normalized[prefix] = values if values
        end
        normalized.each do |key, value|
          raise ArgumentError, "#{key}: takes no hash; a part's attributes are #{key}_attributes:" if value.is_a?(Hash) && !%i[data aria class params].include?(key)
        end
        normalized
      end

      def lc_label!(value, name)
        raise ArgumentError, "#{name} must not be blank" if value.blank?
      end

      # A size the component's parse allowed: a name, or any step of the spacing scale. Returns the
      # class modifier and the style that sets the component's size variable; one of the two is nil.
      def lc_size(variable, size)
        return [ size, nil ] unless size.is_a?(Numeric)
        raise ArgumentError, "Invalid size: #{size}. A spacing step is positive" unless size.positive?

        [ nil, "#{variable}: calc(var(--spacing) * #{size})" ]
      end

      # The style that names floating chrome (the header, the dock, a docked nav) for a view
      # transition. The kit applies the name only while a transition runs: a named element is a
      # backdrop root, and its glass would stop blurring the page the rest of the time.
      def lc_transition_name(name)
        return if name.nil?
        raise ArgumentError, "Invalid transition_name: #{name.inspect}. Expected a CSS identifier, such as \"site-nav\"" unless name.to_s.match?(/\A[a-z_][\w-]*\z/i) && name.to_s != "none"

        { style: "--_lc-transition-name: #{name}" }
      end

      def lc_t(key, **options) = Support.t(key, **options)
  end
end
