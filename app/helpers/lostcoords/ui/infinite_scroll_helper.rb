module Lostcoords::Ui
  module InfiniteScroll
    extend Component
    component classes: %w[lc-infinite-scroll], slots: %w[infinite-scroll infinite-scroll-items infinite-scroll-next infinite-scroll-status],
      attributes: %w[data-lc-infinite-scroll-pages]
    event "lc-infinite-scroll:load", "A page of items was added", detail: { count: "How many arrived", items: "The elements added" }
    element :div
    argument :id, "The list's id, the same on every page: the next page is read from the element with it"
    argument :block, "This page's items"
    option :next, "The next page: its URL, nil on the last page, or a Pagy object (anything with page and next, and page_url if it has one)", required: true
    option :as, "The list element", %i[ul ol div]
    option :more_label, "The link to the next page, shown while it loads and without JavaScript", default: -> { Support.t("lostcoords.ui.infinite_scroll.more") }
    option :items_attributes, "HTML attributes for the list element", default: {}
    option :start, "When the first page after this one loads: :auto as the link comes into view, :manual when the link is pressed (every page after it then loads by itself)", %i[auto manual]
    option :page_param, "The query parameter next: sets to the page number when it builds the URL from a Pagy object without page_url", default: "page"

    # The turbo-frame the next page arrives in, which names the request (Turbo-Frame) for the
    # controller: lc_infinite_scroll_page?(id).
    def self.next_frame(id) = "#{id}-next"
    aria "role=status", "Reads out how many items arrived, or that the next page failed to load"
    aria "aria-busy", "true on the next page's frame while it loads"
  end

  module InfiniteScrollHelper
    # A page of items followed by a link to the next page. With `import "lostcoords/ui"` the link is a
    # lazy turbo-frame: as it reaches the screen the next page's items are appended to the list, the
    # link moves on to the page after, and a status region says how many arrived. Without JavaScript
    # it is a link to the next page.
    def lc_infinite_scroll(id, **options, &block)
      InfiniteScroll.parse(options) => [ { next: following, as:, more_label:, items_attributes:, start:, page_param: }, attributes ]
      lc_label!(id, :id)
      lc_label!(more_label, :more_label)

      url = lc_infinite_scroll_url(following, page_param)
      items = content_tag(as, (capture(&block) if block), **lc_attributes({ data: { slot: "infinite-scroll-items" } }, items_attributes))
      status = tag.p(class: "lc-sr-only", role: "status", data: { slot: "infinite-scroll-status", one: lc_t("lostcoords.ui.infinite_scroll.loaded.one", count: "%{count}"),
        other: lc_t("lostcoords.ui.infinite_scroll.loaded.other", count: "%{count}"), failed: lc_t("lostcoords.ui.infinite_scroll.failed") })
      tag.div(**lc_attributes({ id: id, class: "lc-infinite-scroll", data: { slot: "infinite-scroll" } }, attributes)) do
        safe_join([ items, (lc_infinite_scroll_next(id, url, more_label, start) if url), status ])
      end
    end

    private
      # The next page's URL: given, from Pagy's page_url, or this page's URL with the next page number.
      def lc_infinite_scroll_url(following, page_param)
        return following if following.nil? || following.is_a?(String)
        raise ArgumentError, "next: takes a URL, nil or a Pagy object" unless following.respond_to?(:page) && following.respond_to?(:next)
        return unless following.next
        return following.page_url(:next) if following.respond_to?(:page_url)

        "#{request.path}?#{request.query_parameters.merge(page_param.to_s => following.next.to_s).to_query}"
      end

      # The link loads its page in place, so Turbo doesn't prefetch it on hover: a prefetch that
      # failed would answer the next press from Turbo's cache. start: :manual disables the frame,
      # which Turbo then doesn't load as it comes into view; the press enables it.
      def lc_infinite_scroll_next(id, url, label, start)
        more = lc_button_link_to(url, variant: :outline, rel: "next", data: { turbo_prefetch: false }) do
          lc_spinner(size: :sm, label: nil, data: { icon: "inline-start" }) + label
        end
        content_tag("turbo-frame", more, id: InfiniteScroll.next_frame(id), src: url, loading: "lazy", target: "_top", disabled: (start == :manual),
          data: { slot: "infinite-scroll-next" })
      end
  end
end
