module Lostcoords::Ui
  module Link
    TONES = %i[inherit muted primary].freeze
  end

  module LinkHelper
    # An inline text link. Prose inside lc_prose styles its links already.
    # stretch: true makes the link cover the card or list row it sits in: the whole surface is its
    # target and shows its focus ring, while the link's own text stays its accessible name. Other
    # links and controls on that surface stay above it.
    def lc_link(content = nil, url = nil, tone: :inherit, stretch: false, **attributes, &block)
      tone = lc_option!(:tone, tone, Link::TONES)
      url, content = content, capture(&block) if block
      raise ArgumentError, "lc_link needs a URL" if url.blank?

      classes = lc_class("lc-link", (tone unless tone == :inherit), (:stretch if stretch))
      link_to(content, url, **lc_attributes({ class: classes, data: { slot: "link" } }, attributes))
    end
  end
end
