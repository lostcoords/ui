require "test_helper"

module Lostcoords::Ui
  class DockTest < HelperTest
    test "by default the dock's menu carries its controller, as in 0.22" do
      delegated_panels(false) do
        html = render('<%= lc_dock id: "dock" do |dock| %><%= dock.menu label: "Create" do |menu| %><%= menu.action "New note", icon: "pencil-square" %><% end %><% end %>')
        menu = html.at_css("[data-slot=dock-menu]")
        assert_equal [ "lc-menu", nil ], [ menu["data-controller"], menu["data-lc-menu"] ]
      end
    end

    test "the dock holds the destinations and an action menu" do
      html = render(<<~ERB)
        <%= lc_dock id: "dock" do |dock| %>
          <%= dock.nav label: "Sections" do |nav| %><%= nav.link "Home", "/", icon: "home", current: true %><% end %>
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
      assert_equal %w[lc-nav-list lc-nav-list--row lc-nav-list--fill lc-nav-list--dock], nav["class"].split
      assert_equal "lc-glass lc-glass--panel lc-glass--thick", nav.at_css("> span[data-slot=nav-glass][aria-hidden=true]")["class"]
      assert_equal %w[Create menu false create-menu lc-menu#toggle], [ trigger["aria-label"], trigger["aria-haspopup"], trigger["aria-expanded"], trigger["aria-controls"], trigger["data-action"] ]
      assert_equal %w[manual Create top end popover], [ panel["popover"], panel["aria-label"], panel["data-side"], panel["data-align"], panel["data-lc-menu-target"] ]
      assert_equal %w[true click->lc-menu#close], menu.at_css("> div[data-slot=dock-scrim]").then { |scrim| [ scrim["aria-hidden"], scrim["data-action"] ] }
      assert_nil panel.at_css("[data-slot=dock-scrim]"), "a menu owns only its items"
      assert_equal [ "button", "New note", "-1", "true", "click->lc-menu#close notes#add", "--_lc-dock-action-index: 1" ],
        [ note.name, note.at_css("[data-slot=dock-action-label]").text, note["tabindex"], note["data-primary"], note["data-action"], note["style"] ]
      assert_equal [ "a", "/projects/new", nil, "--_lc-dock-action-index: 2" ], [ project.name, project["href"], project["data-primary"], project["style"] ]
      assert_nil html.at_css("[data-slot=dock-space]"), "the page's end keeps the dock's room, not a spacer"
    end

    test "any one part is a dock, and until: says from where it hides" do
      alone = render('<%= lc_dock(until: :md) do |dock| %><%= dock.action "New group", icon: "plus", href: "/groups/new" %><% end %>').at_css("[data-slot=dock]")
      button = alone.at_css("> a[data-slot=dock-button]")

      assert_equal %w[lc-dock lc-dock--until-md], alone["class"].split
      assert_equal [ "/groups/new", "New group", "lc-glass lc-glass--disc lc-glass--thick" ], [ button["href"], button["aria-label"], button["class"] ]
      assert_equal "button", render('<%= lc_dock do |dock| %><%= dock.action "Add", icon: "plus" %><% end %>').at_css("[data-slot=dock-button]").name
      assert_equal "lc-dock", render('<%= lc_dock(until: false) do |dock| %><%= dock.action "Add", icon: "plus" %><% end %>').at_css("[data-slot=dock]")["class"]
      assert_raises(ArgumentError) { view.lc_dock(until: :xl) { "" } }
      assert_raises(ArgumentError) { view.lc_dock }
    end

    test "transition_name: names the dock only while a view transition runs" do
      dock = render('<%= lc_dock(transition_name: "mobile-dock") do |dock| %><%= dock.action "Add", icon: "plus" %><% end %>').at_css("[data-slot=dock]")

      assert_equal "--_lc-transition-name: mobile-dock", dock["style"]
      assert_raises(ArgumentError) { view.lc_dock(transition_name: "two words") { "" } }
      assert_raises(ArgumentError) { view.lc_dock(transition_name: "none") { "" } }
    end
  end
end
