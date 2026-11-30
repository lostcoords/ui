require "test_helper"

module Lostcoords::Ui
  class ToggleTest < HelperTest
    test "a toggle link marks itself current instead of pressed" do
      link = fragment(view.lc_toggle("May", href: "/stats?month=5", active: true, data: { turbo_frame: "stats" })).at_css("a")
      assert_equal "/stats?month=5", link["href"]
      assert_equal "true", link["aria-current"]
      assert_equal "stats", link["data-turbo-frame"]
      assert_nil link["aria-pressed"]
      assert_nil link["data-controller"]

      assert_nil fragment(view.lc_toggle("June", href: "/stats")).at_css("a")["aria-current"]
      assert_raises(ArgumentError) { view.lc_toggle("Off", href: "/", disabled: true) }
    end

    test "a toggle with a name wraps a visually hidden radio" do
      label = fragment(view.lc_toggle(name: :source, value: "friend", active: true, input: { class: "peer" }) { "A friend" }).at_css("label")
      radio = label.at_css("input[type=radio]")
      assert_equal %w[source friend], [ radio["name"], radio["value"] ]
      assert radio.key?("checked")
      assert_equal %w[sr-only peer], radio["class"].split
      assert_equal "A friend", label.text
      assert_equal "toggle", label["data-slot"]
      refute fragment(view.lc_toggle("Search", name: :source)).at_css("input").key?("checked")
    end

    test "a toggle whose caller sets aria-pressed leaves the state to the caller" do
      button = fragment(view.lc_toggle("Food", aria: { pressed: "true" }, data: { value: "food" })).at_css("button")
      assert_equal "true", button["aria-pressed"]
      assert_nil button["data-controller"]
      assert_nil button["data-action"]
      assert_equal "button", button["type"]
      assert_raises(ArgumentError) { view.lc_toggle("Food", active: true, aria: { pressed: true }) }
    end

    test "a toggle never opens anything" do
      [ { aria: { haspopup: "dialog" } }, { "aria-haspopup": "menu" }, { "aria-expanded": "false" } ].each do |attributes|
        error = assert_raises(ArgumentError) { view.lc_toggle("JPY", **attributes) }
        assert_match "lc_select_trigger", error.message
        assert_raises(ArgumentError) { view.lc_toggle("JPY", href: "/jpy", **attributes) }
        assert_raises(ArgumentError) { view.lc_toggle("JPY", name: :currency, **attributes) }
      end
    end

    test "an icon-only toggle keeps its label as the accessible name" do
      button = fragment(view.lc_toggle("Bold", icon: "bold", icon_only: true, active: true)).at_css("button")
      assert_equal "true", button["aria-pressed"]
      assert_equal "true", button["data-icon-only"]
      assert_equal "Bold", button.at_css("span.sr-only").text
      assert_equal "true", button.at_css("svg")["aria-hidden"]
      assert_nil button.at_css("svg")["data-icon"]
      assert_includes button["class"].split, "aspect-square"
      assert_includes button["class"].split, "px-0"

      tip = fragment(view.lc_toggle("Italic", icon: "italic", icon_only: true, tooltip: true)).at_css("[data-slot=tooltip]")
      assert_equal "Italic", tip.at_css("[data-slot=tooltip-content]").text
      assert_equal "true", tip.at_css("[data-slot=tooltip-content]")["aria-hidden"]
      assert tip.at_css("button[data-slot=toggle][aria-pressed=false]")

      described = fragment(view.lc_toggle("Pin", icon: "bookmark", icon_only: true, tooltip: "Keep at the top", id: "pin")).at_css("[data-slot=tooltip]")
      assert_equal "pin-tooltip", described.at_css("button")["aria-describedby"]

      link = fragment(view.lc_toggle("Grid", icon: "squares-2x2", icon_only: true, href: "/grid", active: true)).at_css("a")
      assert_equal "true", link["aria-current"]
      assert_equal "Grid", link.at_css(".sr-only").text

      radio = fragment(view.lc_toggle("List", icon: "list-bullet", icon_only: true, name: "view", value: "list")).at_css("label")
      assert radio.at_css("input[type=radio][value=list]")
      assert_equal "List", radio.at_css("span.sr-only").text
    end

    test "icon: adds a leading icon to a labelled toggle" do
      button = fragment(view.lc_toggle("Pinned", icon: "bookmark")).at_css("button")
      assert_equal "inline-start", button.at_css("svg")["data-icon"]
      assert_equal "Pinned", button.text
      assert_raises(ArgumentError) { view.lc_toggle("Bold", icon_only: true) }
      assert_raises(ArgumentError) { view.lc_toggle(icon: "bold", icon_only: true) }
    end

    test "a toggle pill owns its pressed state and keeps the caller's action" do
      pill = fragment(view.lc_toggle("Design", active: true, data: { action: "filters#change" }))
      assert_equal "lc-toggle", pill.at_css("button")["data-controller"]
      assert_equal "click->lc-toggle#toggle filters#change", pill.at_css("button")["data-action"]
    end

    test "toggles reject disabled links and unknown sizes" do
      assert_raises(ArgumentError) { view.lc_toggle("Disabled link", href: "/", disabled: true) }
      assert_raises(ArgumentError) { view.lc_toggle("Disabled link", href: "/", **{ "disabled" => true }) }
      assert_raises(ArgumentError) { view.lc_toggle("Legacy size", size: :nav) }
    end
  end
end
