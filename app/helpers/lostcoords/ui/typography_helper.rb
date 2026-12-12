module Lostcoords::Ui
  module Heading
    extend Component
    component classes: %w[lc-heading lc-heading--display lc-heading--subheading lc-heading--title lc-anchor lc-anchor-target],
      slots: %w[heading-anchor], variables: %w[--lc-anchor-gap]
    element :h1, :h2, :h3, :h4, :h5, :h6, option: :as
    argument :content, "Its text; or pass a block"
    option :level, "Its place in the outline, 1 to 6", [ 2, 1, 3, 4, 5, 6 ]
    option :size, "Its look, apart from its level", %i[heading display title subheading]
    option :anchor, "true links it to itself (it needs id:); an id links it to an element around it, such as its <section>", default: false
    option :as, "Sets text in a heading role without making it a heading, such as an amount in a row (:span)", default: nil
    removed :trim, "set text-box in your own CSS", "0.18.0"
  end

  module Text
    extend Component
    component classes: %w[lc-text lc-text--caption lc-text--destructive lc-text--eyebrow lc-text--label lc-text--muted lc-text--primary lc-text--small lc-text--success lc-text--warning]
    element :p, option: :as
    argument :content, "Its text; or pass a block"
    option :size, "Its type role", %i[body small label caption eyebrow]
    option :tone, "Its colour role", %i[default muted primary success warning destructive]
    option :as, "The element, such as :span inside a row", default: :p
    removed :trim, "set text-box in your own CSS", "0.18.0"
  end

  module TypographyHelper
    def lc_heading(content = nil, **options, &block)
      Heading.parse(options) => [ { level:, size:, anchor:, as: }, attributes ]
      target = anchor == true ? attributes[:id].to_s : anchor.presence&.to_s
      raise ArgumentError, "anchor: true needs an id" if anchor == true && target.blank?

      content = capture(&block) if block
      content = tag.a(content, href: "##{target}", class: "lc-anchor", data: { slot: "heading-anchor" }) if target
      classes = [ lc_class("lc-heading", (size unless size == :heading)), ("lc-anchor-target" if anchor == true) ]
      content_tag(as || "h#{level}", content, **lc_attributes({ class: classes }, attributes))
    end

    def lc_text(content = nil, **options, &block)
      Text.parse(options) => [ { size:, tone:, as: }, attributes ]
      classes = lc_class("lc-text", (size unless size == :body), (tone unless tone == :default))
      content_tag(as, content, **lc_attributes({ class: classes }, attributes), &block)
    end
  end
end
