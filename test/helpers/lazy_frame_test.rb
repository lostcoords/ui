require "test_helper"

module Lostcoords::Ui
  class LazyFrameTest < HelperTest
    test "a lazy frame is busy behind skeleton lines, with a hidden message and retry" do
      frame = fragment(view.lc_lazy_frame("activity", src: "/activity", class: "w-full")).at_css("turbo-frame")

      assert_equal({ "id" => "activity", "src" => "/activity", "loading" => "lazy", "aria-busy" => "true", "data-slot" => "lazy-frame" },
        frame.to_h.slice("id", "src", "loading", "aria-busy", "data-slot"))
      assert_equal %w[lc-lazy-frame w-full], frame["class"].split
      assert_equal 3, frame.css("> [data-slot=lazy-frame-placeholder] > [data-slot=skeleton]").size
      assert_equal "Loading…", frame.at_css("[data-slot=lazy-frame-placeholder] .lc-sr-only").text
      message = frame.at_css("> [data-slot=lazy-frame-error] > [data-slot=lazy-frame-message]")
      assert_equal [ "alert", "", "This couldn't load." ], [ message["role"], message.text, message["data-message"] ]
      assert_equal "Try again", frame.at_css("[data-lc-lazy-frame-retry]").text
      assert_nil frame["data-lc-poll"]
      link = frame.at_css("> [data-slot=lazy-frame-fallback] > a")
      assert_equal [ "/activity", "Open this section" ], [ link["href"], link.text ]
      assert_equal "Recent activity", fragment(view.lc_lazy_frame("activity", src: "/activity", link_label: "Recent activity")).at_css("[data-slot=lazy-frame-fallback] a").text
    end

    test "a lazy frame takes its own placeholder, a number of lines, and an interval to poll at" do
      own = render('<%= lc_lazy_frame("chart", src: "/chart") do %><div class="h-40">Chart</div><% end %>').at_css("[data-slot=lazy-frame-placeholder]")
      assert_equal "Chart", own.at_css(".h-40").text
      assert_empty own.css("[data-slot=skeleton]")
      assert_equal 1, fragment(view.lc_lazy_frame("one", src: "/one", skeleton: 1)).css("[data-slot=skeleton]").size

      { "15s" => "15s", 15.seconds => "15s", 2.minutes => "120s", 0.5 => "500ms", "500ms" => "500ms" }.each do |poll, attribute|
        assert_equal attribute, fragment(view.lc_lazy_frame("status", src: "/status", poll: poll)).at_css("turbo-frame")["data-lc-poll"]
      end
      assert_raises(ArgumentError) { view.lc_lazy_frame("status", src: "/status", poll: "often") }
      assert_raises(ArgumentError) { view.lc_lazy_frame("status", src: "/status", skeleton: -1) }
      assert_raises(ArgumentError) { view.lc_lazy_frame("status") }
    end

    test "padding: pads the frame's own parts, and error_attributes: reach the failure message's row" do
      assert_equal %w[lc-lazy-frame lc-lazy-frame--padding-sm], fragment(view.lc_lazy_frame("activity", src: "/activity", padding: :sm)).at_css("turbo-frame")["class"].split
      assert_equal %w[lc-lazy-frame], fragment(view.lc_lazy_frame("activity", src: "/activity")).at_css("turbo-frame")["class"].split
      assert_raises(ArgumentError) { view.lc_lazy_frame("activity", src: "/activity", padding: :lg) }
      error = fragment(view.lc_lazy_frame("activity", src: "/activity", error_attributes: { data: { testid: "failed" } })).at_css("[data-slot=lazy-frame-error]")
      assert_equal "failed", error["data-testid"]
      assert error.at_css("> [data-slot=lazy-frame-message][role=alert]")
      assert_equal "lazy-frame-error", fragment(view.lc_lazy_frame("activity", src: "/activity", error_attributes: { data: { slot: "mine" } })).at_css("turbo-frame > div:last-child")["data-slot"]
    end

    test "an infinite list is its items, a lazy frame with a link to the next page, and a status region" do
      root = render('<%= lc_infinite_scroll("places", next: "/places?page=2", items_attributes: { class: "grid" }) do %><li>Café</li><% end %>').at_css("#places")

      assert_equal [ "lc-infinite-scroll", "infinite-scroll" ], [ root["class"], root["data-slot"] ]
      assert_equal %w[infinite-scroll-items infinite-scroll-next infinite-scroll-status], root.element_children.map { |child| child["data-slot"] }
      list = root.at_css("> ul[data-slot=infinite-scroll-items]")
      assert_equal [ "grid", "Café" ], [ list["class"], list.text ]
      frame = root.at_css("> turbo-frame")
      assert_equal({ "id" => "places-next", "src" => "/places?page=2", "loading" => "lazy", "target" => "_top" }, frame.to_h.slice("id", "src", "loading", "target"))
      link = frame.at_css("> a")
      assert_equal [ "/places?page=2", "next", "Load more", "false" ], [ link["href"], link["rel"], link.text, link["data-turbo-prefetch"] ]
      status = root.at_css("> [role=status]")
      assert_equal [ "%{count} more item loaded", "%{count} more items loaded" ], [ status["data-one"], status["data-other"] ]

      last = fragment(view.lc_infinite_scroll("places", next: nil, as: :ol)).at_css("#places")
      assert last.at_css("> ol[data-slot=infinite-scroll-items]")
      assert_nil last.at_css("turbo-frame")
    end

    PagyLike = Struct.new(:page, :next)
    PagyWithUrls = Struct.new(:page, :next) do
      def page_url(which) = "/pagy/#{which}/#{self.next}"
    end

    test "an infinite list takes Pagy's next page" do
      controller = ApplicationController.new
      controller.request = ActionDispatch::TestRequest.create("PATH_INFO" => "/places", "QUERY_STRING" => "q=tea&page=1")
      view = controller.view_context

      assert_equal "/places?page=2&q=tea", next_url(view, PagyLike.new(1, 2))
      assert_equal "/pagy/next/2", next_url(view, PagyWithUrls.new(1, 2))
      assert_nil next_url(view, PagyLike.new(3, nil))
      assert_raises(ArgumentError) { view.lc_infinite_scroll("places", next: 2) }
      assert_equal "/places?p=2&page=1&q=tea", fragment(view.lc_infinite_scroll("places", next: PagyLike.new(1, 2), page_param: :p)).at_css("turbo-frame")["src"]
    end

    test "start: :manual disables the first link's frame, so it loads when pressed" do
      frame = fragment(view.lc_infinite_scroll("places", next: "/places?page=2", start: :manual)).at_css("turbo-frame")

      assert_equal [ "disabled", "lazy", "/places?page=2" ], [ frame["disabled"], frame["loading"], frame["src"] ]
      assert_nil fragment(view.lc_infinite_scroll("places", next: "/places?page=2")).at_css("turbo-frame")["disabled"]
      assert_raises(ArgumentError) { view.lc_infinite_scroll("places", next: "/x", start: :later) }
    end

    test "lc_infinite_scroll_page? says whether a request is the list's next page, by the frame it names" do
      controller = ApplicationController.new
      controller.request = ActionDispatch::TestRequest.create("HTTP_TURBO_FRAME" => "places-next")

      assert controller.send(:lc_infinite_scroll_page?, "places")
      assert_not controller.send(:lc_infinite_scroll_page?, "cafes")
      assert controller.view_context.lc_infinite_scroll_page?("places")
      controller.request = ActionDispatch::TestRequest.create
      assert_not controller.send(:lc_infinite_scroll_page?, "places")
    end

    private
      def next_url(view, pagy) = fragment(view.lc_infinite_scroll("places", next: pagy)).at_css("turbo-frame")&.[]("src")
  end
end
