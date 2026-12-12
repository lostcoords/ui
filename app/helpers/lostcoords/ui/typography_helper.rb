module Lostcoords::Ui
  module Text
    extend Component
  end

  module Heading
    extend Component
    BREAKPOINTS = %i[sm md lg].freeze
    SIZES = %i[heading display title subheading].freeze
  end

  module TypographyHelper
    def lc_heading(content = nil, **options, &block)
      Heading.parse(options) => [ { level:, size:, size_from:, tone:, anchor:, as: }, attributes ]
      target = anchor == true ? attributes[:id].to_s : anchor.presence&.to_s
      raise ArgumentError, "anchor: true needs an id" if anchor == true && target.blank?

      content = capture(&block) if block
      content = tag.a(content, href: "##{target}", class: "lc-anchor", data: { slot: "heading-anchor" }) if target
      classes = [ lc_class("lc-heading", (size unless size == :heading), (tone unless tone == :default)), *lc_heading_sizes(size_from), ("lc-anchor-target" if anchor == true) ]
      content_tag(as || "h#{level}", content, **lc_attributes({ class: classes }, attributes))
    end

    def lc_text(content = nil, **options, &block)
      Text.parse(options) => [ { size:, tone:, as: }, attributes ]
      classes = lc_class("lc-text", (size unless size == :body), (tone unless tone == :default))
      content_tag(as, content, **lc_attributes({ class: classes }, attributes), &block)
    end

    private
      # size_from: { sm: :title } is the class lc-heading--sm-title, which sets the role from sm up.
      def lc_heading_sizes(size_from)
        (size_from || {}).map do |breakpoint, size|
          raise ArgumentError, "Invalid size_from: key #{breakpoint.inspect}. Expected one of: #{Heading::BREAKPOINTS.map(&:inspect).join(', ')}" unless Heading::BREAKPOINTS.include?(breakpoint.to_s.to_sym)
          raise ArgumentError, "Invalid size_from: #{size.inspect}. Expected one of: #{Heading::SIZES.map(&:inspect).join(', ')}" unless Heading::SIZES.include?(size.to_s.to_sym)

          "lc-heading--#{breakpoint}-#{size}"
        end
      end
  end
end
