module Lostcoords::Ui
  # What every component helper is built from: class names, attribute merging, option checks and
  # translations. lc_tw is the one public method, for a host's own class lists.
  module Support
    # spec/attributes.yml, which attributes.ts reads too. TOKEN_LISTS: attributes whose values are lists
    # of tokens, where a caller's join the component's own. ADDITIVE: attributes a caller adds to and
    # never replaces, so nil for one of them means nothing to add.
    ATTRIBUTES = YAML.safe_load_file(File.expand_path("../../../../spec/attributes.yml", __dir__), aliases: false).freeze
    TOKEN_LISTS = ATTRIBUTES.fetch("token_lists").map { |pair| pair.map(&:to_sym) }.freeze
    ADDITIVE = ATTRIBUTES.fetch("additive").map(&:to_sym).freeze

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

      # The attributes of the root, or of a piece (an element inside it the table names under pieces:), from
      # the component's table: the class, its class and what the options add on it, then the data-slot, with
      # extra defaults (a class: of the helper's own goes after the modifiers) and the caller's attributes
      # merged as in lc_attributes. A piece that declares attributes: takes that option's hash as the caller's.
      def lc_piece(component, piece, options, attributes = nil, defaults = {}, required = nil)
        row = piece ? component.pieces.fetch(piece) : component.root
        attributes = options[row["attributes"].to_sym] if row["attributes"]
        classes = [ (lc_class(row["class"], *component.modifier_names(options, piece)) if row["class"]), *Array(defaults[:class]).flatten.compact_blank ].compact.join(" ")
        slot = row["slot"] && { slot: row["slot"] }
        base = { class: classes.presence }.compact.merge(row["attrs"]&.deep_symbolize_keys || {}).merge(defaults.except(:class)).merge(slot ? { data: slot.merge(defaults[:data] || {}) } : {})
        lc_attributes(base, attributes || {}, required)
      end

      def lc_root(component, options, attributes, defaults = {}, required = nil) = lc_piece(component, nil, options, attributes, defaults, required)

      # The component's root element, written from its table: its tag (the as: option, or the element
      # it declares), lc_root's attributes and the content.
      def lc_element(component, options, attributes, content = nil, defaults = {}, required = nil)
        content_tag(component.root_tag(options), content, **lc_root(component, options, attributes, defaults, required))
      end

      # A component that is only its root element around the block: the whole helper, from the table.
      def lc_wrapper(component, options, &block)
        component.parse(options) => [ parsed, attributes ]
        lc_element(component, parsed, attributes, (capture(&block) if block))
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
