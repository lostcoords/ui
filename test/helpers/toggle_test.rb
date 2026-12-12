require "test_helper"

module Lostcoords::Ui
  class ToggleTest < HelperTest
    test "a toggle is a button that owns its pressed state" do
      off = fragment(view.lc_toggle("Bold", data: { action: "click->editor#format" })).at_css("button")
      on = fragment(view.lc_toggle("Bold", pressed: true)).at_css("button")

      assert_equal "button", off["type"]
      assert_equal "false", off["aria-pressed"]
      assert_equal "true", on["aria-pressed"]
      assert_equal "lc-toggle", off["data-controller"]
      assert_equal "click->lc-toggle#toggle click->editor#format", off["data-action"]
      assert_equal %w[lc-toggle lc-toggle--filled lc-toggle--md], off["class"].split
    end

    test "a caller that passes aria-pressed owns the state" do
      button = fragment(view.lc_toggle("Bold", aria: { pressed: true })).at_css("button")

      assert_equal "true", button["aria-pressed"]
      assert_nil button["data-controller"]
      assert_raises(ArgumentError) { view.lc_toggle("Bold", pressed: true, aria: { pressed: true }) }
    end

    test "lc_toggle_to is a chip in a button_to form that flips as it submits" do
      html = fragment(view.lc_toggle_to("Wants to go", "/places/1/saves", pressed: true, method: :delete, params: { list_id: 3 }, icon: "bookmark", form_attributes: { data: { turbo_frame: "_top" } }))
      form = html.at_css("form")
      button = form.at_css("button")

      assert_equal "/places/1/saves", form["action"]
      assert_equal "delete", form.at_css("input[name=_method]")["value"]
      assert_equal "3", form.at_css("input[name=list_id]")["value"]
      assert_includes form["class"].split, "lc-button-form"
      assert_equal "_top", form["data-turbo-frame"]
      assert_equal({ ":scope > button" => { "aria-pressed" => "false" } }, JSON.parse(form["data-lc-optimistic"]))
      assert_equal "true", button["aria-pressed"]
      assert_equal "submit", button["type"]
      assert_nil button["data-controller"]
      assert_equal %w[lc-toggle lc-toggle--filled lc-toggle--md], button["class"].split
      assert_equal "Wants to go", button.text.strip

      off = fragment(view.lc_toggle_to("/saves", variant: :dashed) { "Save" })
      assert_equal "/saves", off.at_css("form")["action"]
      assert_equal "false", off.at_css("button")["aria-pressed"]
      assert_equal({ ":scope > button" => { "aria-pressed" => "true" } }, JSON.parse(off.at_css("form")["data-lc-optimistic"]))
      assert_equal "Save", off.at_css("button").text.strip

      assert_raises(ArgumentError) { view.lc_toggle_to("Save") }
      assert_raises(ArgumentError) { view.lc_toggle_to("Save", "/saves", href: "/x") }
      assert_raises(ArgumentError) { view.lc_toggle_to("Save", "/saves", aria: { pressed: true }) }
    end

    test "a toggle link marks itself current instead of pressed" do
      link = fragment(view.lc_toggle("All", href: "/items", current: true, variant: :dashed, size: :sm)).at_css("a")
      page = fragment(view.lc_toggle("All", href: "/items", current: :page)).at_css("a")
      other = fragment(view.lc_toggle("Open", href: "/items?open=1")).at_css("a")

      assert_equal "/items", link["href"]
      assert_equal "true", link["aria-current"]
      assert_equal "page", page["aria-current"]
      assert_nil other["aria-current"]
      assert_nil link["aria-pressed"]
      assert_nil link["data-controller"]
      assert_equal %w[lc-toggle lc-toggle--dashed lc-toggle--sm], link["class"].split
      assert_raises(ArgumentError) { view.lc_toggle("All", href: "/items", current: :location) }
      assert_raises(ArgumentError) { view.lc_toggle("All", href: "/items", pressed: true) }
      assert_raises(ArgumentError) { view.lc_toggle("All", href: "/items", disabled: true) }
      assert_raises(ArgumentError) { view.lc_toggle("All", current: true) }
    end

    test "an icon-only toggle keeps its label as the accessible name" do
      button = fragment(view.lc_toggle("Bold", icon: "bold", icon_only: true)).at_css("button")

      assert_includes button["class"].split, "lc-toggle--icon-only"
      assert_equal "Bold", button.at_css(".lc-sr-only").text
      assert_nil button.at_css("svg")["data-icon"]
      assert_equal "inline-start", fragment(view.lc_toggle("Bold", icon: "bold")).at_css("svg")["data-icon"]
      assert_raises(ArgumentError) { view.lc_toggle("Bold", icon_only: true) }
      assert_raises(ArgumentError) { view.lc_toggle(icon: "bold", icon_only: true) }

      emoji = fragment(view.lc_toggle("Asia", icon: view.tag.span("🌏"), icon_only: true)).at_css("button")
      assert_equal "🌏", emoji.at_css("> span[data-icon][aria-hidden=true]").text
      assert_equal "Asia", emoji.at_css("> .lc-sr-only").text
    end

    test "with tooltip:, class: places the tooltip around the toggle, and button_attributes: reach the toggle" do
      tooltip = fragment(view.lc_toggle("Bold", icon: "bold", icon_only: true, tooltip: true, class: "ms-2", button_attributes: { data: { lc_hotkey: "b" } })).at_css("[data-slot=tooltip]")
      button = tooltip.at_css("button[data-slot=toggle]")

      assert_equal %w[lc-tooltip ms-2], tooltip["class"].split
      assert_equal [ "b", "false", false ], [ button["data-lc-hotkey"], button["aria-pressed"], button["class"].split.include?("ms-2") ]
      assert_match(/lc_toggle with tooltip: puts type: on the span/, assert_raises(ArgumentError) { view.lc_toggle("Bold", tooltip: true, type: "submit") }.message)
    end

    test "a toggle never opens anything, and an option it lacks names the one meant" do
      error = assert_raises(ArgumentError) { view.lc_toggle("More", aria: { haspopup: "dialog" }) }
      assert_equal "a toggle never opens anything; use lc_select_trigger for a value or lc_button for an action", error.message
      assert_raises(ArgumentError) { view.lc_toggle("More", aria: { expanded: false }) }
      assert_match(/lc_toggle has no active: option; did you mean pressed: or current:\?/, assert_raises(ArgumentError) { view.lc_toggle("More", active: true) }.message)
      assert_raises(ArgumentError) { view.lc_toggle("More", variant: :ghost) }
    end

    test "a tooltip wraps the toggle" do
      html = fragment(view.lc_toggle("Bold", icon: "bold", icon_only: true, tooltip: true))
      assert_equal "Bold", html.at_css("[data-slot=tooltip] > [data-slot=tooltip-content]").text
      assert html.at_css("[data-slot=tooltip] > button[data-slot=toggle]")
    end
  end
end
