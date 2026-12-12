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

    test "shortcut: shows the key at the item's end and says it through aria-keyshortcuts" do
      item = fragment(view.lc_menu_option("Suspend", icon: "pause", shortcut: "s")).at_css("[role=menuitem]")
      kbd = item.at_css("> kbd[data-slot=menu-item-shortcut]")

      assert_equal "S", item["aria-keyshortcuts"]
      assert_equal "true", kbd["aria-hidden"]
      assert_includes kbd["class"], "lc-kbd"
      assert_equal "Suspend", item.at_css("[data-slot=menu-item-label]").text
      assert_equal "Control+Shift+D Meta+Shift+D", fragment(view.lc_menu_option("Duplicate", shortcut: "mod+shift+d")).at_css("[role=menuitem]")["aria-keyshortcuts"]
      assert_equal "Alt+ArrowUp", fragment(view.lc_menu_option("Move up", shortcut: "alt+up")).at_css("[role=menuitem]")["aria-keyshortcuts"]
      assert_equal "Delete", fragment(view.lc_menu_option("Trash", href: "/t", method: :delete, shortcut: "delete")).at_css("[role=menuitem]")["aria-keyshortcuts"]
      assert_nil fragment(view.lc_menu_option("Rename")).at_css("[role=menuitem]")["aria-keyshortcuts"]
      assert_raises(ArgumentError) { view.lc_menu_option("Rename", shortcut: "hyper+r") }
    end

    test "a hint adds a secondary line inside the accessible name" do
      option = fragment(view.lc_menu_option("Euro", hint: "EUR")).at_css("[role=menuitem]")
      assert_equal "EUR", option.at_css("[data-slot=menu-item-hint]").text
      assert_equal "EuroEUR", option.text
    end

    test "radios are menu radio items with a check mark; a button radio is chosen in place" do
      html = fragment(view.lc_menu_radio("Euro", checked: true, value: "EUR") + view.lc_menu_radio("Yen", checked: false, href: "/currency/jpy"))
      checked, unchecked = html.css("[role=menuitemradio]")
      assert_equal %w[button true EUR click->lc-menu#choose -1], [ checked.name, checked["aria-checked"], checked["value"], checked["data-action"], checked["tabindex"] ]
      assert_equal %w[a false /currency/jpy click->lc-menu#close], [ unchecked.name, unchecked["aria-checked"], unchecked["href"], unchecked["data-action"] ]
      assert checked.at_css("svg[data-slot=menu-item-check][aria-hidden=true]")
      assert_nil fragment(view.lc_menu_option("Plain")).at_css("[aria-checked], [data-slot=menu-item-check]")
      assert_raises(ArgumentError) { view.lc_menu_radio("Bad", checked: "yes") }
      assert_raises(ArgumentError) { view.lc_menu_radio("Bad") }
      assert_match(/lc_menu_option has no checked: option; lc_menu_radio and lc_menu_checkbox take it/, assert_raises(ArgumentError) { view.lc_menu_option("Euro", checked: true) }.message)
    end

    test "checkboxes are menu checkbox items that flip without closing the menu" do
      option = fragment(view.lc_menu_checkbox("Pinned", checked: false, icon: "star")).at_css("button[role=menuitemcheckbox]")
      assert_equal %w[false click->lc-menu#check], [ option["aria-checked"], option["data-action"] ]
      assert option.at_css("svg[data-slot=menu-item-check]")
      assert_equal "true", fragment(view.lc_menu_checkbox("Pinned", checked: true)).at_css("[role=menuitemcheckbox]")["aria-checked"]
      assert_equal %w[lc-menu-item lc-menu-item--switch], fragment(view.lc_menu_checkbox("Dark", checked: false, variant: :switch)).at_css("[role=menuitemcheckbox]")["class"].split
      assert_equal %w[lc-menu-item], fragment(view.lc_menu_checkbox("Dark", checked: false)).at_css("[role=menuitemcheckbox]")["class"].split
      assert_equal "look: was removed in 0.24.0; use variant:", assert_raises(ArgumentError) { view.lc_menu_checkbox("Dark", checked: false, look: :switch) }.message
      assert_match(/lc_menu_option has no checkbox: option/, assert_raises(ArgumentError) { view.lc_menu_option("Pinned", checkbox: true) }.message)
    end

    test "current: marks the option that links to the page the reader is on" do
      option = fragment(view.lc_menu_option("Groups", href: "/groups", current: true)).at_css("a[role=menuitem]")

      assert_equal "page", option["aria-current"]
      assert_nil fragment(view.lc_menu_option("Groups", href: "/groups")).at_css("a")["aria-current"]
      assert_raises(ArgumentError) { view.lc_menu_option("Groups", current: true) }
      assert_raises(ArgumentError) { view.lc_menu_option("Groups", href: "/groups", current: "yes") }
    end

    test "a disabled option stays reachable and says it is disabled" do
      option = fragment(view.lc_menu_option("Archive", disabled: true)).at_css("button[role=menuitem]")
      assert_equal "true", option["aria-disabled"]
      refute option.key?("disabled")
      assert_equal "-1", option["tabindex"]
    end

    test "trigger: false renders only the panel for a controller hosted elsewhere" do
      menu = fragment(view.lc_menu(id: "row", label: "Row actions", trigger: false) { view.lc_menu_option("Edit") })
      panel = menu.at_css("[data-slot=menu]")
      assert_equal "row", panel["id"]
      assert_equal "Row actions", panel["aria-label"]
      assert_nil panel["aria-labelledby"]
      assert_equal "popover", panel["data-lc-menu-target"]
      assert_nil menu.at_css("[data-controller], button[aria-haspopup]")

      popover = fragment(view.lc_popover(id: "pay", label: "How to pay", title: "Pay Alex", trigger: false) { "Bank" }).at_css("[data-slot=popover]")
      assert_equal "dialog", popover["role"]
      assert_equal "pay-title", popover["aria-labelledby"]
      assert_equal "popover", popover["data-lc-popover-target"]
      assert_raises(ArgumentError) { view.lc_menu(id: "row", trigger: false, trigger_attributes: { class: "flex" }) { "" } }
      # Alone, the panel is the outer element: class: lands on it, with panel_attributes:.
      alone = fragment(view.lc_menu(id: "row", trigger: false, class: "w-48", panel_attributes: { data: { kind: "row" } }) { "" }).at_css("#row")
      assert_equal [ "w-48", "row" ], [ (alone["class"].split & %w[w-48]).first, alone["data-kind"] ]
    end

    test "a method renders a form so non-GET actions work from a menu" do
      html = fragment(view.lc_menu_option("Leave", href: "/memberships/1", method: :delete, params: { reason: "moved" }, form_attributes: { data: { turbo_confirm: "Sure?" } }, tone: :destructive))
      form = html.at_css("form")
      assert_equal "/memberships/1", form["action"]
      assert_equal "Sure?", form["data-turbo-confirm"]
      assert_equal "lc-button-form", form["class"]
      assert_equal "delete", form.at_css("input[name=_method]")["value"]
      assert_equal "moved", form.at_css("input[name=reason]")["value"]
      button = form.at_css("button[role=menuitem]")
      assert_equal %w[lc-menu-item lc-menu-item--destructive], button["class"].split
      assert_equal "click->lc-menu#close", button["data-action"]
      assert_raises(ArgumentError) { view.lc_menu_option("Leave", method: :delete) }
    end

    test "form: names a form elsewhere on the page for the option to submit" do
      button = fragment(view.lc_menu_option("Delete", tone: :destructive, type: "submit", form: "delete-entry", data: { turbo_confirm: "Sure?" })).at_css("button[role=menuitem]")
      assert_equal "delete-entry", button["form"]
      assert_equal "submit", button["type"]
      assert_equal "Sure?", button["data-turbo-confirm"]
      assert_equal "click->lc-menu#close", button["data-action"]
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

    test "an icon trigger is a quiet icon button named by the label" do
      html = fragment(view.lc_menu(id: "row", label: "Actions for Alex", trigger: :icon, icon: "ellipsis-horizontal", trigger_attributes: { class: "ms-auto" }) { view.lc_menu_option("Edit") })
      trigger = html.at_css("#row-trigger")
      assert_equal "Actions for Alex", trigger["aria-label"]
      assert_equal "menu", trigger["aria-haspopup"]
      assert_equal "row", trigger["aria-controls"]
      assert_equal "lc-menu#toggle", trigger["data-action"]
      assert_includes trigger["class"].split, "ms-auto"
      assert_includes trigger["class"].split, "lc-icon-button--quiet"
      assert trigger.at_css("svg[aria-hidden=true]")
      assert_equal "row-trigger", html.at_css("#row")["aria-labelledby"]
    end

    test "an icon trigger takes trigger_variant: and is quiet only without one" do
      trigger = ->(**options) { fragment(view.lc_menu(id: "more", label: "More", trigger: :icon, **options) { "" }).at_css("#more-trigger")["class"].split }
      assert_equal %w[lc-icon-button lc-icon-button--ghost lc-icon-button--md lc-icon-button--quiet], trigger.()
      assert_equal %w[lc-icon-button lc-icon-button--secondary lc-icon-button--md], trigger.(trigger_variant: :secondary)
      assert_equal %w[lc-icon-button lc-icon-button--ghost lc-icon-button--sm], trigger.(trigger_variant: :ghost, trigger_size: :sm)
      assert_equal %w[lc-button lc-button--secondary lc-button--md], fragment(view.lc_menu(id: "more", label: "More") { "" }).at_css("#more-trigger")["class"].split
    end

    test "trigger attributes reach the trigger without overriding its wiring" do
      trigger = fragment(view.lc_menu(id: "acct", label: "Account", trigger: :icon, trigger_attributes: { title: "ada@example.com", data: { action: "other#thing" } }) { "Body" }).at_css("#acct-trigger")
      assert_equal "ada@example.com", trigger["title"]
      assert_equal "acct", trigger["aria-controls"]
      assert_includes trigger["data-action"], "lc-menu#toggle"
    end

    test "menu groups label their options and keep them on the menu's columns" do
      html = fragment(view.lc_menu(id: "currency", label: "Currency") do
        view.lc_menu_group("Suggested", id: "suggested", class: "pt-1", data: { kind: "geo" }) { view.lc_menu_radio("Euro", checked: true) }
      end)
      group = html.at_css("#currency > [role=group]")
      assert_equal [ "suggested", "suggested-label", "menu-group", "geo" ], [ group["id"], group["aria-labelledby"], group["data-slot"], group["data-kind"] ]
      assert_equal "pt-1", group["class"]
      assert_equal %w[Suggested presentation], group.at_css("#suggested-label[data-slot=menu-group-label]").then { |label| [ label.text, label["role"] ] }
      assert_equal "Euro", group.at_css("[role=menuitemradio]").text.strip
      assert_raises(ArgumentError) { view.lc_menu_group("", id: "x") { "" } }
    end

    test "menus wire their trigger, panel and options" do
      menu = view.lc_menu(id: "actions", label: "Project actions", panel_attributes: { data: { lc_menu_target: "wrong" } }) { view.lc_menu_option("Delete", tone: "destructive", data: { action: "project#delete" }) }
      html = fragment(menu)
      assert_equal "menu", html.at_css("#actions")["role"]
      assert_equal "popover", html.at_css("#actions")["data-lc-menu-target"]
      assert_equal "actions-trigger", html.at_css("#actions")["aria-labelledby"]
      assert_equal "lc-menu#toggle", html.at_css("#actions-trigger")["data-action"]
      assert_equal "click->lc-menu#close project#delete", html.at_css("[role=menuitem]")["data-action"]
    end

    test "menus reject unknown tones and alignments and disabled links" do
      assert_raises(ArgumentError) { view.lc_menu_option("Loud", tone: :loud) }
      assert_raises(ArgumentError) { view.lc_menu(id: "menu", align: :middle) { "Body" } }
      assert_raises(ArgumentError) { view.lc_menu_option("Disabled link", href: "/", **{ "disabled" => true }) }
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
      assert_equal "trigger", trigger["data-lc-menu-target"]
      assert_equal "click->stats#track lc-menu#toggle", trigger["data-action"]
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

    test "menus reject unknown trigger kinds and raw markup" do
      assert_raises(ArgumentError) { view.lc_menu(id: "m", trigger: :link) { "Body" } }
      assert_raises(ArgumentError) { view.lc_menu(id: "m", trigger: :select) { "Body" } }
      assert_raises(ArgumentError) { view.lc_menu(id: "m", trigger: "<b>raw</b>") { "Body" } }
    end
  end
end
