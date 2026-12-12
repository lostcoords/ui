module Lostcoords::Ui
  module Text
    extend Component
    component classes: %w[lc-text lc-text--caption lc-text--destructive lc-text--eyebrow lc-text--label lc-text--muted lc-text--on-primary lc-text--primary lc-text--small lc-text--success lc-text--warning],
      variables: %w[--lc-text-ink]
    element :p, option: :as
    argument :content, "Its text; or pass a block"
    option :size, "Its type role", %i[body small label caption eyebrow]
    option :tone, "Its colour role. default is --lc-text-ink, which an app sets on the text or around it for an ink of its own, such as an unknown value's. on_primary is for text on the primary fill, a little softer than a heading. A <strong> in muted text keeps the full ink", %i[default muted primary success warning destructive on_primary]
    option :as, "The element, such as :span inside a row", default: :p
  end

  module Heading
    extend Component
    BREAKPOINTS = %i[sm md lg].freeze
    SIZES = %i[heading display title subheading].freeze
    component classes: %w[lc-heading lc-heading--display lc-heading--subheading lc-heading--title lc-anchor lc-anchor-target] +
      BREAKPOINTS.product(SIZES).map { |breakpoint, size| "lc-heading--#{breakpoint}-#{size}" } +
      %w[lc-heading--destructive lc-heading--muted lc-heading--on-primary lc-heading--primary lc-heading--success lc-heading--warning],
      slots: %w[heading-anchor], variables: %w[--lc-anchor-gap], attributes: %w[data-lc-anchor-target]
    element :h1, :h2, :h3, :h4, :h5, :h6, option: :as
    argument :content, "Its text; or pass a block"
    option :level, "Its place in the outline, 1 to 6", [ 2, 1, 3, 4, 5, 6 ]
    option :size, "Its look, apart from its level", SIZES
    option :size_from, "A look from a breakpoint up, such as { sm: :title } for a heading that grows from sm; the keys are sm, md and lg", [ Hash ], default: nil
    option :tone, "Its colour role, as lc_text's tone:; default is the foreground", Text.values(:tone)
    option :anchor, "true links it to itself (it needs id:); an id links it to an element around it, such as its <section>, which a plain element takes as data-lc-anchor-target to keep sticky chrome off its top edge when the link scrolls to it", default: false
    option :as, "Sets text in a heading role without making it a heading, such as an amount in a row (:span)", default: nil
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
