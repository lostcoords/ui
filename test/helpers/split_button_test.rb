require "test_helper"

module Lostcoords::Ui
  class SplitButtonTest < HelperTest
    test "by default a split button carries the menu's controller, as in 0.22" do
      delegated_panels(false) do
        root = fragment(view.lc_split_button("Add", id: "add", menu_label: "More") { "" }).at_css("[data-slot=split-button]")
        assert_equal [ "lc-menu", nil ], [ root["data-controller"], root["data-lc-menu"] ]
      end
    end

    test "a split button is an action and a toggle that opens a menu" do
      html = render(<<~ERB)
        <%= lc_split_button("Add expense", id: "add", href: "/expenses/new", icon: "plus", menu_label: "More ways to add", variant: :outline, size: :sm, block: true,
              class: "mt-2", action_attributes: { data: { turbo_frame: "modal" } }, toggle_attributes: { class: "px-1" }, menu_attributes: { class: "w-64" }) do %>
          <%= lc_menu_option "Import a CSV" %>
        <% end %>
      ERB
      root = html.at_css("[data-slot=split-button][data-lc-menu]")
      action, toggle = root.css("> .lc-button")
      menu = root.at_css("> #add[role=menu]")

      assert_equal %w[lc-panel-host lc-split-button lc-split-button--block lc-split-button--outline mt-2], root["class"].split
      assert_equal %w[a /expenses/new split-button-action modal], [ action.name, action["href"], action["data-slot"], action["data-turbo-frame"] ]
      assert_equal %w[lc-button lc-button--outline lc-button--sm px-1], toggle["class"].split
      assert_equal [ "More ways to add", "menu", "false", "add", "lc-menu#toggle" ], [ toggle["aria-label"], toggle["aria-haspopup"], toggle["aria-expanded"], toggle["aria-controls"], toggle["data-action"] ]
      assert_includes menu["class"].split, "w-64"
      assert_equal "Import a CSV", menu.at_css("[role=menuitem]").text
      assert_equal "button", fragment(view.lc_split_button("Save", id: "save") { "" }).at_css("[data-slot=split-button-action]").name
      assert_match(/lc_split_button has no action: option; did you mean action_attributes:\?/, assert_raises(ArgumentError) { view.lc_split_button("Save", id: "save", action: { class: "x" }) { "" } }.message)
    end
  end
end
