require "test_helper"

module Lostcoords::Ui
  class DockTest < HelperTest
    test "the dock holds the destinations and an action menu" do
      html = render(<<~ERB)
        <%= lc_dock id: "dock" do |dock| %>
          <%= dock.nav label: "Sections" do |nav| %><%= nav.link "Home", "/", icon: "home", current: :page %><% end %>
          <%= dock.menu label: "Create" do |menu| %>
            <%= menu.action "New note", icon: "pencil-square", primary: true, data: { action: "notes#add" } %>
            <%= menu.action "New project", icon: "rectangle-stack", href: "/projects/new" %>
          <% end %>
        <% end %>
      ERB
      dock = html.at_css("#dock[data-slot=dock][data-controller=lc-dock]")
      menu = dock.at_css("> [data-slot=dock-menu][data-lc-menu]")
      trigger = menu.at_css("> button[data-slot=dock-button]")
      panel = menu.at_css("> #create-menu[role=menu]")
      note, project = panel.css("> [role=menuitem]")

      assert_equal %w[lc-dock lc-dock--until-sm], dock["class"].split
      assert dock.key?("data-lc-top-layer-floor"), "panels open above the dock"
      nav = dock.at_css("> nav[aria-label=Sections]")
      assert_equal %w[lc-nav-list lc-nav-list--horizontal lc-nav-list--fill lc-nav-list--dock], nav["class"].split
      assert_equal "lc-glass lc-glass--panel", nav.at_css("> span[data-slot=nav-list-glass][aria-hidden=true]")["class"]
      assert_equal %w[Create menu false create-menu], [ trigger["aria-label"], trigger["aria-haspopup"], trigger["aria-expanded"], trigger["aria-controls"] ]
      assert_equal %w[manual Create top end], [ panel["popover"], panel["aria-label"], panel["data-side"], panel["data-align"] ]
      assert_equal [ "true", "" ], menu.at_css("> div[data-slot=dock-scrim]").then { |scrim| [ scrim["aria-hidden"], scrim["data-lc-menu-close"] ] }
      assert_nil panel.at_css("[data-slot=dock-scrim]"), "a menu owns only its items"
      assert_equal [ "button", "New note", "-1", "true", "notes#add", "--_lc-dock-action-index: 1" ],
        [ note.name, note.at_css("[data-slot=dock-action-label]").text, note["tabindex"], note["data-primary"], note["data-action"], note["style"] ]
      assert_equal [ "a", "/projects/new", nil, "--_lc-dock-action-index: 2" ], [ project.name, project["href"], project["data-primary"], project["style"] ]
      assert_nil html.at_css("[data-slot=dock-space]"), "the page's end keeps the dock's room, not a spacer"
    end
  end
end
