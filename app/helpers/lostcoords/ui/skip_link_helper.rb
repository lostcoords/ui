module Lostcoords::Ui
  module SkipLink
    extend Component
    component classes: %w[lc-skip-link], slots: %w[skip-link]
    element :a
    argument :target, "The id it skips to; \"#main\" by default"
    option :label, "Its text", default: -> { Support.t("lostcoords.ui.skip_link.label") }
  end

  module SkipLinkHelper
    # The first focusable element on a page; it stays hidden until it receives keyboard focus. Give
    # its target, the page's <main>, tabindex="-1", so every browser moves focus there.
    def lc_skip_link(target = "#main", **options)
      SkipLink.parse(options) => [ { label: }, attributes ]
      link_to(label, target, **lc_attributes({ class: "lc-skip-link", data: { slot: "skip-link" } }, attributes))
    end
  end
end
