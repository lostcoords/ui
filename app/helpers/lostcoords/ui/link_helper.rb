module Lostcoords::Ui
  module Link
    extend Component
  end

  module LinkHelper
    # An inline text link. Prose inside lc_prose styles its links already.
    def lc_link(content = nil, url = nil, **options, &block)
      Link.parse(options) => [ { tone:, size:, stretch: }, attributes ]
      url, content = content, capture(&block) if block
      raise ArgumentError, "lc_link needs a URL" if url.blank?

      classes = lc_class("lc-link", (tone unless tone == :default), (size unless size == :default), (:stretch if stretch))
      link_to(content, url, **lc_attributes({ class: classes, data: { slot: "link" } }, attributes))
    end
  end
end
