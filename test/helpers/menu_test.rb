require "test_helper"

module Lostcoords::Ui
  class MenuTest < HelperTest
    test "options render a leading icon or custom content hidden from assistive technology" do
      icon = fragment(view.lc_menu_option("Rename", icon: "pencil")).at_css("[role=menuitem]")
      leading = icon.at_css("[data-slot=menu-item-leading]")
      assert_equal "true", leading["aria-hidden"]
      assert leading.at_css("svg")
      assert_equal "Rename", icon.text.strip

      emoji = fragment(view.lc_menu_option("Sushi", leading: view.tag.span("🍣"))).at_css("[data-slot=menu-item-leading]")
      assert_equal "🍣", emoji.text

      plain = fragment(view.lc_menu_option("Copy")).at_css("[role=menuitem]")
      assert_nil plain.at_css("[data-slot=menu-item-leading]")
      assert_raises(ArgumentError) { view.lc_menu_option("Both", icon: "pencil", leading: "x".html_safe) }
    end

    test "trigger: false renders only the panel for a controller hosted elsewhere" do
      menu = fragment(view.lc_menu(id: "row", label: "Row actions", trigger: false) { view.lc_menu_option("Edit") })
      panel = menu.at_css("[data-slot=menu]")
      assert_equal "row", panel["id"]
      assert_equal "Row actions", panel["aria-label"]
      assert_nil panel["aria-labelledby"]
      assert_nil menu.at_css("[data-controller], button[aria-haspopup]")

      popover = fragment(view.lc_popover(id: "pay", label: "How to pay", title: "Pay Alex", trigger: false) { "Bank" }).at_css("[data-slot=popover]")
      assert_equal "dialog", popover["role"]
      assert_equal "pay-title", popover["aria-labelledby"]
      assert_raises(ArgumentError) { view.lc_menu(id: "row", trigger: false, trigger_attributes: { class: "flex" }) { "" } }
      # Alone, the panel is the outer element: class: lands on it, with panel_attributes:.
      alone = fragment(view.lc_menu(id: "row", trigger: false, class: "w-48", panel_attributes: { data: { kind: "row" } }) { "" }).at_css("#row")
      assert_equal [ "w-48", "row" ], [ (alone["class"].split & %w[w-48]).first, alone["data-kind"] ]
    end

    test "the panel is a manual popover that says where it opens" do
      panel = ->(**options) { fragment(view.lc_menu(id: "more", label: "More", **options) { "" }).at_css("[role=menu]") }
      assert_equal %w[manual bottom end], [ panel.()["popover"], panel.()["data-side"], panel.()["data-align"] ]
      assert_equal %w[top start], [ panel.(side: :top, align: :start)["data-side"], panel.(side: :top, align: :start)["data-align"] ]
      assert_equal %w[lc-panel lc-menu lc-glass lc-glass--menu], panel.()["class"].split
      assert_equal "lc-panel-host", fragment(view.lc_menu(id: "more", label: "More") { "" }).at_css("[data-lc-menu]")["class"]
      assert_raises(ArgumentError) { view.lc_menu(id: "more", side: :left) { "" } }
    end

    test "trigger_size: sizes the icon and custom triggers" do
      trigger = ->(**options) { fragment(view.lc_menu(id: "row", label: "Row actions", **options) { "" }).at_css("#row-trigger")["class"].split }
      assert_includes trigger.(trigger: :icon), "lc-icon-button--md"
      small = trigger.(trigger: :icon, trigger_size: :sm)
      assert_includes small, "lc-icon-button--sm"
      refute_includes small, "lc-icon-button--md"
      assert_includes trigger.(trigger: view.tag.span("AL"), trigger_size: :sm), "lc-icon-button--sm"
      assert_raises(ArgumentError) { view.lc_menu(id: "row", trigger: :icon, trigger_size: :xl) { "" } }
    end

    test "an icon trigger takes trigger_variant: and is quiet only without one" do
      trigger = ->(**options) { fragment(view.lc_menu(id: "more", label: "More", trigger: :icon, **options) { "" }).at_css("#more-trigger")["class"].split }
      assert_equal %w[lc-icon-button lc-icon-button--ghost lc-icon-button--md lc-icon-button--quiet], trigger.()
      assert_equal %w[lc-icon-button lc-icon-button--secondary lc-icon-button--md], trigger.(trigger_variant: :secondary)
      assert_equal %w[lc-icon-button lc-icon-button--ghost lc-icon-button--sm], trigger.(trigger_variant: :ghost, trigger_size: :sm)
      assert_equal %w[lc-button lc-button--secondary lc-button--md], fragment(view.lc_menu(id: "more", label: "More") { "" }).at_css("#more-trigger")["class"].split
    end

    test "menus take the shared trigger and placement options" do
      build = ->(**options) { fragment(view.lc_menu(id: "panel", label: "Open", **options) { "" }) }
      button = build.(trigger_variant: :ghost, trigger_size: :sm).at_css("#panel-trigger")
      assert_equal %w[lc-button lc-button--ghost lc-button--sm], button["class"].split
      assert_includes build.(trigger: :icon, trigger_size: :lg).at_css("#panel-trigger")["class"].split, "lc-icon-button--lg"
      assert_equal "top", build.(side: :top).at_css("#panel")["data-side"]
      assert_raises(ArgumentError) { build.(trigger_variant: :nope) }
      assert_raises(ArgumentError) { build.(trigger_size: :xl) }
      assert_raises(ArgumentError) { build.(side: :left) }
    end

    test "a trigger part renders its own element with the panel's wiring merged in" do
      html = fragment(view.lc_menu(id: "members", label: "Member") do |menu|
        menu.trigger(class: "w-48", data: { action: "click->stats#track" }) { |attrs| view.lc_select_trigger("All members", label: "Member", popup: :menu, size: :sm, **attrs) }
        view.lc_menu_option("Alex")
      end)
      trigger = html.at_css("button#members-trigger")
      assert_equal "select-trigger", trigger["data-slot"]
      assert_equal "Member: All members", trigger.text
      assert_equal "menu", trigger["aria-haspopup"]
      assert_equal "false", trigger["aria-expanded"]
      assert_equal "members", trigger["aria-controls"]
      assert_equal "click->stats#track", trigger["data-action"]
      assert_includes trigger["class"].split, "w-48"
      assert_includes trigger["class"].split, "lc-select-trigger--sm"
      assert_equal 1, html.css("button[aria-haspopup]").size
      assert_equal "members-trigger", html.at_css("#members")["aria-labelledby"]
      assert_equal "Alex", html.at_css("#members [role=menuitem]").text.strip
      assert_raises(ArgumentError) { view.lc_menu(id: "m", label: "M") { |menu| menu.trigger } }

      erb = <<~ERB
        <%= lc_menu id: "cat", label: "Category" do |menu| %>
          <% menu.trigger do |attrs| %>
            <%= lc_select_trigger(label: "Category", popup: :menu, **attrs) do %><strong>Food</strong><% end %>
          <% end %>
          <%= lc_menu_option "Travel" %>
        <% end %>
      ERB
      html = fragment(view.render(inline: erb))
      assert_equal "Food", html.at_css("button#cat-trigger strong").text
      assert_nil html.at_css("#cat button[data-slot=select-trigger]")
    end

    test "class: and the root's attributes place the host, which the kit runs with no controller, and panel_attributes: reach the menu" do
      html = fragment(view.lc_menu(id: "payer", label: "Payer", class: "flex min-w-0", data: { controller: "picker", role: "from" }, panel_attributes: { class: "w-64" }) { "" })
      root = html.at_css("div:has(> #payer)")
      assert_equal "picker", root["data-controller"]
      assert_equal "", root["data-lc-menu"]
      assert_equal "from", root["data-role"]
      assert_includes root["class"].split, "flex"
      assert_not_includes root["class"].split, "inline-flex"
      assert_equal [ "w-64", "menu" ], [ (html.at_css("#payer")["class"].split & %w[w-64]).first, html.at_css("#payer")["data-slot"] ]
      assert_nil html.at_css("#payer")["data-controller"]
      assert_match(/wrapper_attributes: was removed in 0\.24\.0; class: and the host's other attributes go on lc_menu itself; panel_attributes: takes the panel's/,
        assert_raises(ArgumentError) { view.lc_menu(id: "payer", wrapper_attributes: { class: "flex" }) { "" } }.message)
      assert_match(/wrapper_attributes: was removed in 0\.24\.0; class: and the host's other attributes go on lc_popover itself/,
        assert_raises(ArgumentError) { view.lc_popover(id: "pay", label: "Pay", wrapper_attributes: {}) { "" } }.message)
    end
  end
end
