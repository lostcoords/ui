module Lostcoords::Ui
  # The 0.17 attribute merger, which resolves Tailwind conflicts. Helpers not yet ported to lc-* classes use it.
  module LegacyHelper
    SPLIT_BUTTON_BASE = "relative inline-flex max-w-full min-w-0 items-stretch"
    SPLIT_BUTTON_ACTION = "min-w-0 flex-1 rounded-e-none border-e-0"
    # The two halves press as one pill, so neither lifts on its own.
    SPLIT_BUTTON_PART = "motion-safe:lc-enabled:hover:translate-none motion-safe:lc-enabled:active:translate-none"
    SPLIT_BUTTON_TOGGLE =
      "shrink-0 px-0 rounded-s-none [&_svg]:size-4 " \
      "motion-safe:[&_svg]:transition-transform motion-safe:[&_svg]:duration-(--lc-motion-quick) aria-expanded:[&_svg]:rotate-180"
    SPLIT_BUTTON_TOGGLE_WIDTHS = { sm: "w-control-sm", md: "w-control-md", lg: "w-control-lg" }.freeze
    # Outline halves already share a visible edge; filled and transparent halves draw one from their ink.
    SPLIT_BUTTON_DIVIDER = "border-s border-s-[color-mix(in_oklab,currentColor_24%,transparent)]"

    # Builders that helpers not yet ported still call. Each returns the ported component's classes.
    def lc_glass_class(shape: :bar, thick: false, extra: nil)
      lc_tw(lc_glass_classes(shape, thick ? :thick : :regular), extra)
    end

    def lc_button_class(variant: :primary, tone: :default, size: :md, block: false, extra: nil)
      variant, tone = :primary, :destructive if variant.to_sym == :destructive
      lc_tw(lc_button_root(variant, tone, size, block)[:class], extra)
    end

    def lc_icon_button_class(shape: :circle, size: :md, icon_size: size, variant: :ghost, tone: :default, extra: nil)
      lc_tw(lc_icon_button_classes(size: size, icon_size: icon_size, shape: shape, variant: variant, tone: tone), extra)
    end

    def lc_card_class(padding: :md, extra: nil)
      lc_tw(lc_class("lc-card", (:"padding-#{padding}" unless padding.to_sym == :md)), extra)
    end

    def lc_stack_class(gap: :content, extra: nil)
      lc_tw(lc_class("lc-stack", (gap unless gap.to_sym == :content)), extra)
    end

    def lc_inline_class(gap: :related, extra: nil)
      lc_tw(lc_class("lc-inline", (gap unless gap.to_sym == :related)), extra)
    end

    def lc_section_header_class(extra: nil)
      lc_tw("lc-section-header", extra)
    end

    def lc_heading_class(size: :heading, extra: nil)
      lc_tw(lc_class("lc-heading", (size unless size.to_sym == :heading)), extra)
    end

    def lc_text_class(size: :body, tone: :default, extra: nil)
      lc_tw(lc_class("lc-text", (size unless size.to_sym == :body), (tone unless tone.to_sym == :default)), extra)
    end

    def lc_link_class(tone: :inherit, extra: nil)
      lc_tw(lc_class("lc-link", (tone unless tone.to_sym == :inherit)), extra)
    end

    def lc_toggle_group_class(extra: nil)
      lc_tw("lc-toggle-group lc-toggle-group--segmented", extra)
    end

    private
      # required: attributes the component needs to work, merged last so a caller can't override them.
      def lc_legacy_attributes(defaults, attributes, required = nil)
        return lc_legacy_attributes(lc_legacy_attributes(defaults, attributes), required) if required

        defaults = lc_legacy_normalize(defaults)
        attributes = lc_legacy_normalize(attributes)
        merged = defaults.merge(attributes)
        merged[:class] = lc_tw(CGI.unescape_html(class_names(defaults[:class], attributes[:class]))) if defaults.key?(:class) || attributes.key?(:class)
        %i[data aria].each do |key|
          next unless defaults[key].is_a?(Hash) && attributes[key].is_a?(Hash)

          merged[key] = defaults[key].merge(attributes[key])
        end
        %i[controller action].each do |key|
          next unless defaults.dig(:data, key)

          merged[:data] ||= {}
          merged[:data][key] = [ defaults[:data][key], attributes.dig(:data, key) ].join(" ").split.uniq.join(" ")
        end
        merged
      end

      def lc_legacy_normalize(attributes)
        normalized = attributes.deep_symbolize_keys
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
        normalized
      end

      # The hint and error paragraphs under a field or choice group. With an id, controls can point
      # aria-describedby at them.
      def lc_field_messages(id, hint, errors)
        [
          (tag.p(hint, id: ("#{id}-hint" if id), class: "m-0 text-small text-muted-foreground", data: { slot: "field-description" }) if hint.present?),
          (tag.p(safe_join(errors, tag.br), id: ("#{id}-error" if id), class: "m-0 text-small text-destructive", role: "alert", data: { slot: "field-error" }) if errors.any?)
        ].compact
      end
  end
end
