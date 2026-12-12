module Lostcoords::Ui
  module Pagination
    extend Component
    component classes: %w[lc-pagination],
      slots: %w[pagination pagination-gap pagination-link pagination-list pagination-next pagination-page pagination-previous pagination-status pagination-word]
    element :nav
    argument :pagy, "A Pagy object, or anything with page and last (or pages); without a block or url:, its page_url(n) builds the links"
    argument :block, "Takes a page number and returns its URL"
    option :page, "The current page, without a Pagy object"
    option :pages, "How many pages there are, without a Pagy object"
    option :url, "A URL with {page} where the number goes, such as projects_path(page: \"{page}\")"
    option :slots, "How many places the numbers and gaps take, as Pagy's slots: (its own, else 7); under 7 there is no first and last page and no gap", [ Integer ], default: nil
    option :label, "Names the navigation", default: -> { Support.t("lostcoords.ui.pagination.label") }

    SLOTS = 7
    # Each end's chevron, rel and slot.
    STEPS = {
      previous: { icon: "chevron-left", rel: "prev", slot: "pagination-previous" },
      next: { icon: "chevron-right", rel: "next", slot: "pagination-next" }
    }.freeze
    # The placeholder url: takes, written out or as a route helper escapes it.
    PLACEHOLDER = /\{page\}|%7Bpage%7D/i

    # The page numbers to show and :gap where some are left out, Pagy's way: with 7 slots or more
    # the first and last pages stay, and the current page sits in the middle where it can.
    #
    #   Pagination.series(9, 36, 7) # => [1, :gap, 8, 9, 10, :gap, 36]
    def self.series(page, pages, slots)
      return (1..pages).to_a if slots >= pages

      half = (slots - 1) / 2
      current = page.clamp(1, pages)
      start = if current <= half then 1
      elsif current > pages - slots + half then pages - slots + 1
      else current - half
      end
      series = (start...(start + slots)).to_a
      return series if slots < SLOTS

      series[0] = 1
      series[1] = :gap unless series[1] == 2
      series[-2] = :gap unless series[-2] == pages - 1
      series[-1] = pages
      series
    end
  end

  module PaginationHelper
    # Numbered links to the pages of a list, with previous and next, inside a labelled <nav>. The
    # current page carries aria-current="page". In a narrow container it shows previous, next and
    # "Page 3 of 12". Renders nothing when there is one page.
    #
    #   lc_pagination @pagy
    #   lc_pagination(page: 3, pages: 12) { |page| projects_path(page:) }
    def lc_pagination(pagy = nil, **options, &block)
      Pagination.parse(options) => [ { page:, pages:, url:, slots:, label: }, attributes ]
      lc_label!(label, :label)
      raise ArgumentError, "pass a Pagy object or page: and pages:, not both" if pagy && (page || pages)
      raise ArgumentError, "pass a block or url:, not both" if block && url

      if pagy
        page, pages = pagy.page, (pagy.respond_to?(:last) ? pagy.last : pagy.pages)
        slots ||= pagy.options[:slots] if pagy.respond_to?(:options) && pagy.options.is_a?(Hash)
      end
      raise ArgumentError, "lc_pagination needs a Pagy object, or page: and pages:" if page.nil? || pages.nil?

      page, pages, slots = Integer(page), Integer(pages), Integer(slots || Pagination::SLOTS)
      raise ArgumentError, "slots: must be at least 1" unless slots.positive?
      return if pages < 2

      href = lc_pagination_href(pagy, url, block)
      items = [
        lc_pagination_step(:previous, (page - 1 if page > 1)&.clamp(1, pages), href),
        *Pagination.series(page, pages, slots).map { |number| lc_pagination_page(number, page, href) },
        tag.li(lc_t("lostcoords.ui.pagination.status", page: page, pages: pages), data: { slot: "pagination-status" }),
        lc_pagination_step(:next, (page + 1 if page < pages), href)
      ]
      tag.nav(tag.ul(safe_join(items), data: { slot: "pagination-list" }), **lc_attributes({ class: "lc-pagination", aria: { label: label }, data: { slot: "pagination" } }, attributes))
    end

    private
      # A page's URL: from the block, from url:'s template, or from Pagy's own page_url.
      def lc_pagination_href(pagy, url, block)
        return block if block
        return ->(page) { url.to_s.gsub(Pagination::PLACEHOLDER, page.to_s) } if url
        return ->(page) { pagy.page_url(page) } if pagy.respond_to?(:page_url)

        raise ArgumentError, "lc_pagination needs a page's URL: pass a block or url:"
      end

      def lc_pagination_page(number, page, href)
        return tag.li("…", data: { slot: "pagination-gap" }) if number == :gap

        link = link_to(number.to_s, href.call(number), aria: { label: lc_t("lostcoords.ui.pagination.page", page: number), current: ("page" if number == page) }, data: { slot: "pagination-link" })
        tag.li(link, data: { slot: "pagination-page" })
      end

      # Previous or next; at either end it stays in place as a link with nowhere to go.
      def lc_pagination_step(direction, target, href)
        step = Pagination::STEPS.fetch(direction)
        icon = lc_icon(step[:icon], variant: :mini)
        word = tag.span(lc_t("lostcoords.ui.pagination.#{direction}"), data: { slot: "pagination-word" })
        content = safe_join(direction == :previous ? [ icon, word ] : [ word, icon ])
        link = if target
          link_to(content, href.call(target), rel: step[:rel], data: { slot: "pagination-link" })
        else
          tag.a(content, role: "link", aria: { disabled: true }, data: { slot: "pagination-link" })
        end
        tag.li(link, data: { slot: step[:slot] })
      end
  end
end
