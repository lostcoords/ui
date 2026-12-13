require "test_helper"

module Lostcoords::Ui
  class PaginationTest < HelperTest
    # Pagy 43's public surface: page, last, options and page_url; series is protected there.
    PagyLike = Struct.new(:page, :last, :options) do
      def page_url(page) = "/projects?page=#{page}"
    end

    # Pagy 9 and earlier: pages instead of last, and URLs from a helper, so a block.
    LegacyPagy = Struct.new(:page, :pages)

    test "the series keeps the first and last pages and marks gaps, as Pagy's does" do
      assert_equal [ 1, :gap, 8, 9, 10, :gap, 36 ], Pagination.series(9, 36, 7)
      assert_equal [ 1, 2, 3, 4, 5, :gap, 36 ], Pagination.series(1, 36, 7)
      assert_equal [ 1, :gap, 32, 33, 34, 35, 36 ], Pagination.series(36, 36, 7)
      assert_equal [ 1, 2, 3, 4, 5 ], Pagination.series(3, 5, 7)
      assert_equal [ 4, 5, 6 ], Pagination.series(5, 36, 3)
      assert_equal [ 1, :gap, 32, 33, 34, 35, 36 ], Pagination.series(40, 36, 7)
    end

    test "a pagination is a labelled nav of numbered links, the current one marked" do
      nav = fragment(view.lc_pagination(page: 3, pages: 12) { |page| "/projects?page=#{page}" }).at_css("nav.lc-pagination")

      assert_equal "Pagination", nav["aria-label"]
      pages = nav.css("[data-slot=pagination-page] a")
      assert_equal %w[1 2 3 4 5 … 12], nav.css("[data-slot=pagination-page], [data-slot=pagination-gap]").map(&:text)
      current = pages.find { |link| link["aria-current"] == "page" }
      assert_equal [ "3", "/projects?page=3", "Page 3" ], [ current.text, current["href"], current["aria-label"] ]
      assert_equal 1, nav.css("[aria-current]").size

      previous = nav.at_css("[data-slot=pagination-previous] a")
      following = nav.at_css("[data-slot=pagination-next] a")
      assert_equal [ "/projects?page=2", "prev", "Previous" ], [ previous["href"], previous["rel"], previous.text ]
      assert_equal [ "/projects?page=4", "next", "Next" ], [ following["href"], following["rel"], following.text ]
      assert_equal "Page 3 of 12", nav.at_css("[data-slot=pagination-status]").text
    end

    test "at either end the step stays as a link with nowhere to go" do
      nav = fragment(view.lc_pagination(page: 1, pages: 4, url: "/p/{page}")).at_css("nav")
      previous = nav.at_css("[data-slot=pagination-previous] a")

      assert_nil previous["href"]
      assert_equal [ "link", "true" ], [ previous["role"], previous["aria-disabled"] ]
      assert_equal "/p/2", nav.at_css("[data-slot=pagination-next] a")["href"]
    end

    test "url: fills in {page}, also as a route helper escapes it" do
      nav = fragment(view.lc_pagination(page: 2, pages: 3, url: "/projects?page=%7Bpage%7D&sort=name")).at_css("nav")
      assert_equal "/projects?page=3&sort=name", nav.at_css("[rel=next]")["href"]
    end

    test "a Pagy object gives the page, the count, the slots and the URLs" do
      nav = fragment(view.lc_pagination(PagyLike.new(9, 36, { slots: 5 }))).at_css("nav")

      assert_equal %w[7 8 9 10 11], nav.css("[data-slot=pagination-page]").map(&:text)
      assert_equal "/projects?page=8", nav.at_css("[rel=prev]")["href"]

      legacy = fragment(view.lc_pagination(LegacyPagy.new(2, 3)) { |page| "/old/#{page}" }).at_css("nav")
      assert_equal %w[/old/1 /old/2 /old/3], legacy.css("[data-slot=pagination-page] a").map { |link| link["href"] }
    end

    test "one page renders nothing, and a page past the end has the last page before it" do
      assert_nil view.lc_pagination(page: 1, pages: 1, url: "/{page}")

      nav = fragment(view.lc_pagination(page: 9, pages: 4, url: "/{page}")).at_css("nav")
      assert_equal "/4", nav.at_css("[rel=prev]")["href"]
      assert_nil nav.at_css("[aria-current]")
      assert_equal "true", nav.at_css("[data-slot=pagination-next] a")["aria-disabled"]
    end

    test "it speaks the page's locale" do
      I18n.with_locale(:ja) do
        nav = fragment(view.lc_pagination(page: 3, pages: 12, url: "/{page}")).at_css("nav")
        assert_equal "12ページ中3ページ目", nav.at_css("[data-slot=pagination-status]").text
        assert_equal "3ページ", nav.at_css("[aria-current]")["aria-label"]
      end
    end

    test "it needs the pages and their URLs" do
      assert_raises(ArgumentError) { view.lc_pagination(url: "/{page}") }
      assert_raises(ArgumentError) { view.lc_pagination(page: 1, pages: 3) }
      assert_raises(ArgumentError) { view.lc_pagination(PagyLike.new(1, 3, {}), page: 1, pages: 3) }
      assert_raises(ArgumentError) { view.lc_pagination(page: 1, pages: 3, slots: 0, url: "/{page}") }
    end
  end
end
