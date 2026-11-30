require "test_helper"

module Lostcoords::Ui
  class DockTest < HelperTest
    test "the dock holds the destinations, an action menu and its own space" do
      html = render(<<~ERB)
        <%= lc_dock do |dock| %>
          <%= dock.nav label: "Sections" do |nav| %><%= nav.link "Home", "/", icon: "home", current: true %><% end %>
          <%= dock.menu label: "Create" do |menu| %>
            <%= menu.action "New note", icon: "pencil-square", data: { action: "notes#add" } %>
            <%= menu.action "New project", icon: "rectangle-stack" %>
          <% end %>
        <% end %>
      ERB
      dock = html.at_css("[data-slot=dock][data-controller=lc-dock]")
      assert dock.at_css("nav.lc-dock__nav.lc-nav-list--dock[aria-label=Sections]")
      menu = dock.at_css("[data-slot=dock-menu][data-controller=lc-menu]")
      trigger = menu.at_css("button[data-slot=dock-menu-trigger]")
      assert_equal "create-menu", trigger["aria-controls"]
      assert_equal "Create", trigger["aria-label"]
      actions = menu.css("#create-menu[role=menu] [role=menuitem]")
      assert_equal [ "New note", "New project" ], actions.map(&:text)
      assert_equal "lc-menu#close notes#add", actions.first["data-action"]
      assert_equal [ "--lc-dock-action-index: 1", "--lc-dock-action-index: 2" ], actions.map { |action| action["style"] }
      assert_equal "Close Create", menu.at_css(".lc-dock__scrim")["aria-label"]
      assert dock.at_css(".lc-dock__space[aria-hidden=true]")
    end
  end
end
