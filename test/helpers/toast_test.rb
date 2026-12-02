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

    test "toast regions hold toasts as a manual popover with no live role of their own" do
      html = render('<%= lc_toast_region id: "toasts" do %><%= lc_toast "Saved", timeout: 0 %><% end %>')
      region = html.at_css("#toasts.lc-toast-region")
      assert_equal %w[lc-toast-region toast-region manual], [ region["data-controller"], region["data-slot"], region["popover"] ]
      assert_equal "Saved", region.at_css("[data-slot=toast] [data-slot=toast-message]").text
      assert_equal [ nil, nil ], [ region["role"], region["aria-live"] ], "lc-toast-region announces through its own live nodes"
      assert_nil render('<%= lc_toast "Failed", tone: :destructive %>').at_css("[data-slot=toast]")["role"]
    end

    test "a toast stays by its length, and a destructive one until it is closed" do
      toast = ->(*arguments, **options) { fragment(view.lc_toast(*arguments, **options)).at_css("[data-slot=toast]") }
      timeout = ->(*arguments, **options) { toast.(*arguments, **options)["data-lc-toast-timeout-value"].to_i }

      assert_equal 5000, timeout.("Saved")
      assert_equal 2000 + 70 * 60, timeout.("x" * 60)
      assert_equal 10_000, timeout.("x" * 400)
      assert_equal 0, timeout.("Could not save", tone: :destructive)
      assert_equal 6000, timeout.("Could not save", tone: :destructive, timeout: 6000)
      assert_equal %w[lc-toast lc-toast--destructive lc-glass lc-glass--hud], toast.("Failed", tone: :destructive)["class"].split
      assert_equal %w[click->lc-toast#dismiss true], toast.("Saved").then { |element| [ element["data-action"], element["data-turbo-temporary"] ] }
    end

    test "a toast that stays has a close button, and any toast can have one" do
      close = ->(*arguments, **options) { fragment(view.lc_toast(*arguments, **options)).at_css("button[data-slot=toast-close]") }

      assert_nil close.("Saved")
      assert_equal "Dismiss", close.("Saved", dismissible: true)["aria-label"]
      assert_equal "Dismiss", close.("Saved", timeout: 0)["aria-label"]
      assert close.("Failed", tone: :destructive)
      assert_equal "閉じる", I18n.with_locale(:ja) { close.("Failed", tone: :destructive)["aria-label"] }
      assert_raises(ArgumentError) { view.lc_toast("Saved", timeout: 0, dismissible: false) }
    end

    test "a block is the message, and toast.action puts a control after it" do
      toast = render('<%= lc_toast("Expense deleted.") do |toast| %><% toast.action do %><button>Undo</button><% end %><% end %>').at_css("[data-slot=toast]")
      assert_equal "Expense deleted.", toast.at_css("[data-slot=toast-message]").text
      assert_equal "Undo", toast.at_css("[data-slot=toast-message] + [data-slot=toast-action] button").text

      rich = render("<%= lc_toast do %>Saved <b>twice</b><% end %>").at_css("[data-slot=toast-message]")
      assert_equal "Saved twice", rich.text
      assert_raises(ArgumentError) { view.lc_toast }
    end

    test "toasts reject a negative timeout and an unknown tone" do
      assert_raises(ArgumentError) { view.lc_toast("Saved", timeout: -1) }
      assert_raises(ArgumentError) { view.lc_toast("Saved", tone: :missing) }
    end

    test "toasts take every feedback tone" do
      Alert.values(:tone).each do |tone|
        assert view.lc_toast("Feedback", tone: tone).present?
      end
    end
  end
end
