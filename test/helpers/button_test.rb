require "test_helper"

module Lostcoords::Ui
  class ButtonTest < HelperTest
    test "available_at: in the future waits: aria-disabled, the seconds left, and the content in a template" do
      travel_to Time.utc(2026, 12, 10, 12) do
        button = fragment(view.lc_button("Resend", available_at: 30.seconds.from_now, icon: "envelope")).at_css("button")

        assert_equal "true", button["aria-disabled"]
        assert_nil button["disabled"], "it stays focusable"
        assert_equal Time.current.to_i * 1000 + 30_000, button["data-lc-available-at"].to_i
        assert_equal "Resend in %{seconds} s", button["data-lc-waiting-label"]
        assert_equal "Resend is available", button["data-lc-available-label"]
        assert_equal "Resend in 30 s", button.at_css("> [data-slot=button-wait]").text
        assert_equal "Resend", button.at_css("> template[data-slot=button-ready]").text.strip
        assert_nil button.at_css("> svg"), "the icon waits with the content"
      end
    end

    test "available_at: in the past renders the content, ready, with the moment for the script" do
      travel_to Time.utc(2026, 12, 10, 12) do
        button = fragment(view.lc_button("Resend", available_at: 1.second.ago)).at_css("button")

        assert_nil button["aria-disabled"]
        assert_equal "Resend", button.text
        assert_nil button.at_css("template")
        assert button["data-lc-available-at"]
      end
    end

    test "lc_button_to takes available_at: and waiting_label:, and a cooldown needs a text" do
      travel_to Time.utc(2026, 12, 10, 12) do
        html = fragment(view.lc_button_to("Resend code", "/codes", available_at: 90.seconds.from_now, waiting_label: "Wait %{seconds}s"))
        button = html.at_css("form button")

        assert_equal "true", button["aria-disabled"]
        assert_equal "Wait 90s", button.at_css("[data-slot=button-wait]").text
        assert_equal "Wait %{seconds}s", button["data-lc-waiting-label"]
        I18n.with_locale(:ja) do
          assert_equal "再送信（あと5秒）", fragment(view.lc_button("再送信", available_at: 5.seconds.from_now)).at_css("[data-slot=button-wait]").text
        end
      end
      assert_raises(ArgumentError) { view.lc_button("Resend", available_at: "soon") }
    end

    test "a wait of a minute or more reads as m:ss, and %{time} puts it in a label of your own" do
      travel_to Time.utc(2026, 12, 10, 12) do
        button = fragment(view.lc_button("Resend", available_at: 90.seconds.from_now)).at_css("button")
        assert_equal "Resend in %{time}", button["data-lc-waiting-label"]
        assert_equal "Resend in 1:30", button.at_css("[data-slot=button-wait]").text
        assert_equal "Resend is available", button["data-lc-available-label"]

        assert_equal "Resend in 59 s", fragment(view.lc_button("Resend", available_at: 59.seconds.from_now)).at_css("[data-slot=button-wait]").text
        assert_equal "Next try 0:45", fragment(view.lc_button("Resend", available_at: 45.seconds.from_now, waiting_label: "Next try %{time}")).at_css("[data-slot=button-wait]").text
        assert_equal "Wait 1:01:05", fragment(view.lc_button("Resend", available_at: 3665.seconds.from_now, waiting_label: "Wait %{time}")).at_css("[data-slot=button-wait]").text
        I18n.with_locale(:ja) do
          assert_equal "再送信（あと2:00）", fragment(view.lc_button("再送信", available_at: 120.seconds.from_now)).at_css("[data-slot=button-wait]").text
        end
        assert_equal "Wait is available", fragment(view.lc_button(available_at: 90.seconds.from_now, waiting_label: "Wait %{time}") { "" }).at_css("button")["data-lc-available-label"]
      end
      assert_raises(ArgumentError) { view.lc_button(available_at: 5.seconds.from_now, icon: "envelope") }
    end
  end
end
