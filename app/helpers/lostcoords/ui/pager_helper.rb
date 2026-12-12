module Lostcoords::Ui
  module Pager
    extend Component
    component classes: %w[lc-pager lc-pager--icons], slots: %w[pager pager-direction pager-next pager-previous pager-title]
    element :nav
    option :previous, "The page before, as [title, url]; nil for none"
    option :next, "The page after, as [title, url]; nil for none"
    option :label, "Names the navigation", default: -> { Support.t("lostcoords.ui.pager.label") }
    option :variant, "cards shows each page's title; icons is a pair of arrow buttons named by the pages, for a page's header", %i[cards icons]
    removed :compact, "use variant: :icons", "0.20.0"

    # Each side's arrow and link attributes.
    LINKS = {
      previous: { icon: "arrow-left", rel: "prev", data: { slot: "pager-previous" } },
      next: { icon: "arrow-right", rel: "next", data: { slot: "pager-next" } }
    }.freeze
  end

  module PagerHelper
    # Links to the previous and next pages of a sequence, such as a guide's chapters. The links
    # carry rel="prev" and rel="next".
    def lc_pager(**options)
      Pager.parse(options) => [ { previous:, next: following, label:, variant: }, attributes ]
      lc_label!(label, :label)
      raise ArgumentError, "lc_pager needs a previous or next page" if previous.nil? && following.nil?

      links = { previous: previous, next: following }.map do |direction, page|
        next tag.span(aria: { hidden: true }) if page.nil? && variant == :cards
        next if page.nil?

        lc_pager_link(direction, *page, variant)
      end
      tag.nav(safe_join(links.compact), **lc_attributes({ class: lc_class("lc-pager", (variant unless variant == :cards)), aria: { label: label }, data: { slot: "pager" } }, attributes))
    end

    private
      def lc_pager_link(direction, title, url, variant)
        lc_label!(title, :title)
        word = lc_t("lostcoords.ui.pager.#{direction}")
        link = Pager::LINKS.fetch(direction).except(:icon)
        arrow = lc_icon(Pager::LINKS.dig(direction, :icon), variant: :mini)
        return lc_icon_button_link_to("#{word}: #{title}", url, size: :sm, **link) { arrow } if variant == :icons

        link_to(url, **link) do
          tag.span(safe_join(direction == :previous ? [ arrow, word ] : [ word, arrow ]), data: { slot: "pager-direction" }) +
            tag.span(title, data: { slot: "pager-title" })
        end
      end
  end
end
