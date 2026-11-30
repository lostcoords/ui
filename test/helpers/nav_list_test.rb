require "test_helper"

module Lostcoords::Ui
  class NavListTest < HelperTest
    test "nav lists in a row carry one indicator and mark the current link" do
      html = render(<<~ERB)
        <%= lc_nav_list label: "Project", layout: :responsive, indicator: true, data: { turbo_permanent: true } do |nav| %>
          <%= nav.link "Overview", "/overview", icon: "document-text", current: true, data: { turbo_action: "advance" } %>
          <%= nav.link "/activity", class: "sm:hidden" do %>Activity<% end %>
        <% end %>
      ERB
      nav = html.at_css("nav[data-slot=nav-list]")
      assert_equal "Project", nav["aria-label"]
      assert_equal "lc-nav", nav["data-controller"]
      assert_equal "responsive", nav["data-layout"]
      assert_equal "true", nav["data-turbo-permanent"]
      assert_equal 1, nav.css("> [data-lc-nav-target=indicator][aria-hidden=true]").size
      assert nav.css("li").all? { it["class"].split.include?("contents") }, "items take no box, so hiding a link removes its cell"
      links = nav.css("a[data-slot=nav-link]")
      assert_equal %w[/overview /activity], links.map { it["href"] }
      assert_equal [ "page", nil ], links.map { it["aria-current"] }
      assert_equal %w[link link], links.map { it["data-lc-nav-target"] }
      assert_equal "lc-nav#select", links.first["data-action"]
      assert_equal "advance", links.first["data-turbo-action"]
      assert links.first.at_css("svg[aria-hidden=true]")
      assert_equal "Overview", links.first.at_css("span").text
      assert_equal "Activity", links.last.text
      assert_includes links.last["class"].split, "sm:hidden"
    end

    test "a column nav list without an indicator keeps its 0.7 structure" do
      nav = render('<%= lc_nav_list label: "Docs" do |nav| %><%= nav.link "Install", "/install" %><% end %>').at_css("nav")
      assert_nil nav["data-controller"]
      assert_nil nav["data-layout"]
      assert_nil nav.at_css("[data-slot=nav-indicator]")
      assert_nil nav.at_css("li")["class"]
      assert_nil nav.at_css("a")["data-action"]
      assert_equal "Install", nav.at_css("a").text
    end

    test "nav lists reject unknown layouts, compact rows and links without a URL" do
      assert_raises(ArgumentError) { view.lc_nav_list(label: "Project", layout: :sidebar) }
      assert_raises(ArgumentError) { view.lc_nav_list(label: "Project", layout: :row, compact: true) }
      assert_raises(ArgumentError) { view.lc_nav_link_class(compact: true, layout: :dock) }
      assert_raises(ArgumentError) { Parts::NavList.new(view, false, :row, true).link("Overview", nil) }
    end

    test "nav lists group links and mark the current page" do
      html = render('<%= lc_nav_list label: "Docs" do |nav| %><%= nav.group "Guides" do %><%= nav.link "Install", "/install", current: true %><%= nav.link "Theme", "/theme" %><% end %><% end %>')
      assert_equal "Docs", html.at_css("nav")["aria-label"]
      assert_equal "Guides", html.at_css("[data-slot=nav-group] ul")["aria-label"]
      assert_equal "page", html.at_css("a[href='/install']")["aria-current"]
      assert_nil html.at_css("a[href='/theme']")["aria-current"]
      assert_empty html.css("[id]"), "groups render no ids, so the navigation can appear twice"

      compact = render('<%= lc_nav_list label: "On this page", compact: true do |nav| %><%= nav.link "Usage", "#usage", indent: true %><% end %>')
      assert_equal "true", compact.at_css("nav")["data-compact"]
      assert_includes compact.at_css("li")["class"], "ps-content"
    end
  end
end
