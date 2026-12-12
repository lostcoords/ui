require "test_helper"

module Lostcoords::Ui
  class PopoverTest < HelperTest
    test "an optional blank popover title falls back to its trigger label" do
      [ nil, "", "   " ].each do |title|
        popover = fragment(view.lc_popover(id: "preferences", label: "Preferences", title: title) { "Content" })
        assert_equal "preferences-trigger", popover.at_css("#preferences")["aria-labelledby"]
        assert_equal "Preferences", popover.at_css("#preferences-trigger").text
        assert_nil popover.at_css("h2")
      end
    end

    test "hover: marks the host as a hint, and a popover without it is not one" do
      hint = fragment(view.lc_popover(id: "tip", label: "Streak", hover: true) { "Days in a row" })
      plain = fragment(view.lc_popover(id: "tip2", label: "Streak") { "Days in a row" })

      assert_equal "", hint.at_css(".lc-panel-host")["data-lc-popover-hover"]
      assert_equal "", hint.at_css(".lc-panel-host")["data-lc-popover"]
      assert_nil plain.at_css(".lc-panel-host")["data-lc-popover-hover"]
    end

    test "popovers are labelled dialogs wired to their trigger" do
      popup = view.lc_popover(id: "settings", label: "Settings", title: "Preferences", trigger_variant: :ghost) { view.lc_input(name: "theme") }
      html = fragment(popup)
      assert_equal "dialog", html.at_css("#settings")["role"]
      assert_equal "-1", html.at_css("#settings")["tabindex"]
      assert_equal "settings-title", html.at_css("#settings")["aria-labelledby"]
      assert_equal "lc-popover#toggle", html.at_css("#settings-trigger")["data-action"]
      assert_includes html.at_css("#settings-trigger")["class"].split, "lc-button--ghost"
      assert_nil html.at_css("#settings")["trigger_variant"]
    end

    test "popovers reject an unknown alignment" do
      assert_raises(ArgumentError) { view.lc_popover(id: "panel", label: "Open", align: :left) { "" } }
      assert_raises(ArgumentError) { view.lc_popover(id: "panel") { "" } }
    end

    test "popovers take the shared trigger and placement options" do
      build = ->(**options) { fragment(view.lc_popover(id: "panel", label: "Open", **options) { "" }) }
      button = build.(trigger_variant: :ghost, trigger_size: :sm).at_css("#panel-trigger")
      assert_equal %w[lc-button lc-button--ghost lc-button--sm], button["class"].split
      assert_includes build.(trigger: :icon, trigger_size: :lg).at_css("#panel-trigger")["class"].split, "lc-icon-button--lg"
      assert_equal %w[top manual], build.(side: :top).at_css("#panel").then { |panel| [ panel["data-side"], panel["popover"] ] }
      assert_equal %w[lc-panel lc-popover lc-glass lc-glass--menu], build.().at_css("#panel")["class"].split
      assert_raises(ArgumentError) { build.(trigger_variant: :nope) }
      assert_raises(ArgumentError) { build.(trigger_size: :xl) }
      assert_raises(ArgumentError) { build.(side: :left) }
    end

    test "a popover's icon trigger takes trigger_variant: and is quiet only without one" do
      trigger = ->(**options) { fragment(view.lc_popover(id: "info", label: "Info", trigger: :icon, **options) { "" }).at_css("#info-trigger")["class"].split }
      assert_equal %w[lc-icon-button lc-icon-button--ghost lc-icon-button--md lc-icon-button--quiet], trigger.()
      assert_equal %w[lc-icon-button lc-icon-button--secondary lc-icon-button--md], trigger.(trigger_variant: :secondary)
      assert_equal %w[lc-button lc-button--secondary lc-button--md], fragment(view.lc_popover(id: "info", label: "Info") { "" }).at_css("#info-trigger")["class"].split
    end

    test "a popover's trigger part renders its own element with the panel's wiring" do
      popover = fragment(view.lc_popover(id: "total", label: "Total") do |panel|
        panel.trigger { |attrs| view.tag.button(type: "button", title: "Paid so far", **attrs) { "Total ¥3,000" } }
        "Body"
      end)
      trigger = popover.at_css("button#total-trigger")
      assert_equal "Paid so far", trigger["title"]
      assert_equal "dialog", trigger["aria-haspopup"]
      assert_equal "lc-popover#toggle", trigger["data-action"]
    end

    test "a popover's root is one the kit runs from the document, with no controller" do
      root = fragment(view.lc_popover(id: "note", label: "Note") { "Body" }).at_css("div:has(> #note)")
      assert_equal [ "", nil ], [ root["data-lc-popover"], root["data-controller"] ]
    end

    test "custom trigger content keeps the trigger wiring" do
      html = fragment(view.lc_popover(id: "who", label: "Alex's profile", trigger: view.tag.span("AL")) { "Body" })
      trigger = html.at_css("button#who-trigger")
      assert_equal "AL", trigger.text
      assert_equal "Alex's profile", trigger["aria-label"]
      assert_equal "dialog", trigger["aria-haspopup"]
      assert_equal "lc-popover#toggle", trigger["data-action"]
    end

    test "lc_popover_trigger_attributes wires an element of yours to a panel-only popover" do
      button = fragment(view.tag.button("Credit", **view.lc_popover_trigger_attributes("credit", class: "card-button", data: { credit: "Aiko", action: "click->card#track" }, aria: { describedby: "hint" }))).at_css("button")

      assert_equal "dialog", button["aria-haspopup"]
      assert_equal "false", button["aria-expanded"]
      assert_equal "credit", button["aria-controls"]
      assert_equal "hint", button["aria-describedby"]
      assert_equal "trigger", button["data-lc-popover-target"]
      assert_equal "click->card#track lc-popover#toggle", button["data-action"]
      assert_equal "Aiko", button["data-credit"]
      assert_equal "card-button", button["class"]
      assert_nil button["id"], "many triggers can share one panel"
      assert_raises(ArgumentError) { view.lc_popover_trigger_attributes("") }
    end

    test "lc_menu_trigger_attributes wires an element of yours to a panel-only menu" do
      attributes = view.lc_menu_trigger_attributes("row-menu", aria: { controls: "other" })

      assert_equal({ haspopup: "menu", expanded: false, controls: "row-menu" }, attributes[:aria])
      assert_equal({ lc_menu_target: "trigger", action: "lc-menu#toggle" }, attributes[:data])
    end
  end
end
