require "test_helper"

module Lostcoords::Ui
  class ToastTest < HelperTest
    test "toast regions place themselves per breakpoint" do
      region = fragment(view.lc_toast_region).at_css("[data-slot=toast-region]")
      assert_equal "bottom-end", region["data-placement"]
      assert_nil region["data-mobile-placement"]

      region = fragment(view.lc_toast_region(placement: :bottom_center, mobile_placement: "top_center")).at_css("[data-slot=toast-region]")
      assert_equal "bottom-center", region["data-placement"]
      assert_equal "top-center", region["data-mobile-placement"]
      assert_raises(ArgumentError) { view.lc_toast_region(placement: :middle) }
      assert_raises(ArgumentError) { view.lc_toast_region(mobile_placement: :left) }
    end

    test "toast regions hold toasts and open in the top layer" do
      html = render('<%= lc_toast_region id: "toasts" do %><%= lc_toast "Saved", timeout: 0 %><% end %>')
      region = html.at_css("#toasts.lc-toast-region")
      assert_equal "lc-toast-region", region["data-controller"]
      assert_equal "toast-region", region["data-slot"]
      assert_equal "Saved", region.at_css("[data-slot=toast]").text
      assert_equal %w[status polite], [ region["role"], region["aria-live"] ]
      assert_nil region.at_css("[data-slot=toast]")["role"], "the region announces its toasts"
      assert_equal "alert", render('<%= lc_toast "Failed", tone: :destructive %>').at_css("[data-slot=toast]")["role"]
    end

    test "toasts own accessible native structure" do
      toast = fragment(view.lc_toast("Saved", timeout: 6000, tone: :destructive))
      assert_equal "alert", toast.at_css("div")["role"]
      assert_equal "6000", toast.at_css("div")["data-lc-toast-timeout-value"]
      assert_equal "click->lc-toast#dismiss", toast.at_css("div")["data-action"]
      assert_equal "0", fragment(view.lc_toast("Persistent", timeout: 0)).at_css("[data-controller=lc-toast]")["data-lc-toast-timeout-value"]
    end

    test "toasts reject a negative timeout and an unknown tone" do
      assert_raises(ArgumentError) { view.lc_toast("Saved", timeout: -1) }
      assert_raises(ArgumentError) { view.lc_toast("Saved", tone: :missing) }
    end

    test "toasts take every feedback tone" do
      BadgeHelper::BADGE_TONES.each_key do |tone|
        assert view.lc_toast("Feedback", tone: tone).present?
      end
    end
  end
end
