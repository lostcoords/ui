module Lostcoords::Ui
  module SkipLinkHelper
    # The first focusable element on a page; it stays hidden until it receives keyboard focus. Give
    # its target, the page's <main>, tabindex="-1", so every browser moves focus there.
    def lc_skip_link(target = "#main", label: lc_t("lostcoords.ui.skip_link.label"), **attributes)
      link_to(label, target, **lc_attributes({ class: "lc-skip-link", data: { slot: "skip-link" } }, attributes))
    end
  end
end
