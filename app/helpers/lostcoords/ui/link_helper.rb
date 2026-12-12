module Lostcoords::Ui
  module Link
    extend Component
    component classes: %w[lc-link lc-link--muted lc-link--primary lc-link--stretch], slots: %w[link]
    element :a
    argument :content, "Its text; or pass a block"
    argument :url, "Where it goes; with a block it is the first argument"
    option :tone, "Its colour: default is the text's own, or muted or primary", %i[default muted primary]
    flag :stretch, "Covers the card or list row it sits in, which shows its focus ring; its text stays the name, and other controls stay above it"
    removed :tone, "use tone: :default", "0.24.0", value: :inherit
  end

  module LinkHelper
    # An inline text link. Prose inside lc_prose styles its links already.
    def lc_link(content = nil, url = nil, **options, &block)
      Link.parse(options) => [ { tone:, stretch: }, attributes ]
      url, content = content, capture(&block) if block
      raise ArgumentError, "lc_link needs a URL" if url.blank?

      classes = lc_class("lc-link", (tone unless tone == :default), (:stretch if stretch))
      link_to(content, url, **lc_attributes({ class: classes, data: { slot: "link" } }, attributes))
    end
  end
end
