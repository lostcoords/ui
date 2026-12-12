module Lostcoords::Ui
  module Breadcrumb
    extend Component
    component classes: %w[lc-breadcrumb], slots: %w[breadcrumb breadcrumb-item]
    element :nav
    argument :items, "The trail, as [label, url] pairs; the last is the current page and needs no URL"
    option :label, "Names the navigation", default: -> { Support.t("lostcoords.ui.breadcrumb.label") }
  end

  module BreadcrumbHelper
    # items: [[label, url], …, label]. The last item is the current page.
    def lc_breadcrumb(items, **options)
      Breadcrumb.parse(options) => [ { label: }, attributes ]
      items = Array(items).map { |item| Array(item) }
      raise ArgumentError, "lc_breadcrumb needs at least one item" if items.empty?

      tag.nav(**lc_attributes({ class: "lc-breadcrumb", aria: { label: label }, data: { slot: "breadcrumb" } }, attributes)) do
        tag.ol do
          safe_join(items.each_with_index.map do |(text, url), index|
            current = index == items.size - 1
            item = current || url.nil? ? tag.span(text, aria: { current: ("page" if current) }) : link_to(text, url)
            tag.li(safe_join([ item, (lc_icon("chevron-right", variant: :mini) unless current) ].compact), data: { slot: "breadcrumb-item" })
          end)
        end
      end
    end
  end
end
