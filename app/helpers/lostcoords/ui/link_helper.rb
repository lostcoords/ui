module Lostcoords::Ui
  module Link
    extend Component
  end

  module LinkHelper
    # An inline text link. Prose inside lc_prose styles its links already.
    def lc_link(content = nil, url = nil, **options, &block)
      Link.parse(options) => [ look, attributes ]
      url, content = content, capture(&block) if block
      raise ArgumentError, "lc_link needs a URL" if url.blank?

      link_to(content, url, **lc_root(Link, look, attributes))
    end
  end
end
