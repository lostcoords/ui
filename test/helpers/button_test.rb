require "test_helper"

module Lostcoords::Ui
  class ButtonTest < HelperTest
    test "a button is a typed button with the default look" do
      button = fragment(view.lc_button("Save")).at_css("button")

      assert_equal "button", button["type"]
      assert_equal "button", button["data-slot"]
      assert_equal %w[lc-button lc-button--primary lc-button--md], button["class"].split
      assert_equal "Save", button.text
    end

    test "variant, tone, size and block are classes, and the caller's classes follow them" do
      button = fragment(view.lc_button("Delete", variant: "secondary", tone: :destructive, size: :sm, block: true, class: "w-40")).at_css("button")
      assert_equal %w[lc-button lc-button--secondary lc-button--destructive lc-button--sm lc-button--block w-40], button["class"].split

      glass = fragment(view.lc_button("Menu", variant: :glass)).at_css("button")
      assert_equal %w[lc-button lc-button--glass lc-button--md lc-glass lc-glass--bar], glass["class"].split
    end

    test "options are strict and a removed one names its replacement" do
      assert_raises(ArgumentError) { view.lc_button("Save", variant: :loud) }
      assert_raises(ArgumentError) { view.lc_button("Save", tone: :warning) }
      assert_raises(ArgumentError) { view.lc_button("Save", size: :xl) }
      assert_raises(ArgumentError) { view.lc_button("Save", icon: "plus", icon_position: :top) }
      error = assert_raises(ArgumentError) { view.lc_button("Delete", variant: :destructive) }
      assert_equal "Invalid variant: :destructive for lc_button. Expected one of: :primary, :secondary, :outline, :ghost, :glass, :inset", error.message
    end

    test "an icon sits before or after the content and says which side it is on" do
      start = fragment(view.lc_button("Add", icon: "plus")).at_css("button")
      assert_equal "inline-start", start.at_css("svg")["data-icon"]
      assert_equal "true", start.at_css("svg")["aria-hidden"]
      assert_equal "svg", start.children.first.name

      trailing = fragment(view.lc_button("Next", icon: "arrow-right", icon_position: :end)).at_css("button")
      assert_equal "inline-end", trailing.at_css("svg")["data-icon"]
      assert_equal "svg", trailing.children.last.name

      block = render('<%= lc_button(icon: "plus") do %><strong>Add</strong><% end %>').at_css("button")
      assert_equal "Add", block.at_css("strong").text
    end

    test "a busy button is disabled and busy, and keeps its content, which its stylesheet covers with a spinner" do
      button = fragment(view.lc_button("Saving", busy: true, icon: "check")).at_css("button")

      assert button.key?("disabled")
      assert_equal "true", button["aria-busy"]
      assert_equal "Saving", button.text
      assert button.at_css("svg[data-icon=inline-start]"), "its icon stays, so its width holds"
      assert_nil button.at_css("[data-slot=spinner]")
      assert_nil fragment(view.lc_button("Save")).at_css("button")["aria-busy"]
      error = assert_raises(ArgumentError) { view.lc_button("Save", loading: true) }
      assert_match "use busy:", error.message
    end

    test "a button link is a link that can't be disabled" do
      link = fragment(view.lc_button_link_to("Docs", "/docs", variant: :outline, target: "_blank")).at_css("a")
      assert_equal "/docs", link["href"]
      assert_equal "_blank", link["target"]
      assert_equal "button", link["data-slot"]
      assert_nil link["type"]
      assert_includes link["class"].split, "lc-button--outline"

      block = render('<%= lc_button_link_to("/docs", icon: "book-open") do %>Docs<% end %>').at_css("a")
      assert_equal "/docs", block["href"]
      assert_equal "Docs", block.text.strip
      assert_raises(ArgumentError) { view.lc_button_link_to("Docs", "/docs", disabled: true) }
    end

    test "button_to keeps Rails' form, method and CSRF behaviour, and its form leaves the layout" do
      html = fragment(view.lc_button_to("Archive", "/projects/1", method: :delete, tone: :destructive, params: { soft: true },
        form_attributes: { class: "inline", data: { turbo_confirm: "Archive?" } }))
      form = html.at_css("form")
      button = form.at_css("button")

      assert_equal "/projects/1", form["action"]
      assert_equal "post", form["method"]
      assert_equal "delete", form.at_css("input[name=_method]")["value"]
      assert_equal "true", form.at_css("input[name=soft]")["value"]
      assert_equal %w[lc-button-form inline], form["class"].split
      assert_equal "Archive?", form["data-turbo-confirm"]
      assert_equal "submit", button["type"]
      assert_equal %w[lc-button lc-button--primary lc-button--destructive lc-button--md], button["class"].split
      error = assert_raises(ArgumentError) { view.lc_button_to("Archive", "/projects/1", form: { class: "inline" }) }
      assert_equal "form: takes no hash; a part's attributes are form_attributes:", error.message
    end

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


    test "elevated and layout are classes on every button helper" do
      assert_equal %w[lc-button lc-button--primary lc-button--md lc-button--stacked lc-button--elevated], fragment(view.lc_button("Go", layout: :stacked, elevated: true)).at_css("button")["class"].split
      assert_includes fragment(view.lc_button_link_to("Go", "/", layout: :adaptive, elevated: true)).at_css("a")["class"].split, "lc-button--adaptive"
      assert_includes fragment(view.lc_button_to("Go", "/", elevated: true)).at_css("button")["class"].split, "lc-button--elevated"
      assert_raises(ArgumentError) { view.lc_button("Go", variant: :glass, elevated: true) }
    end
  end
end
