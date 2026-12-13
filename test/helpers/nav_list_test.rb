require "test_helper"

module Lostcoords::Ui
  class NavListTest < HelperTest
    test "a nav list is a labelled nav of links with one indicator" do
      html = render(<<~ERB)
        <%= lc_nav_list(label: "Settings", id: "settings", class: "w-60") do |nav| %>
          <%= nav.link "General", "/general", current: :page, icon: "cog-6-tooth" %>
          <%= nav.link "Members", "/members", count: 12, class: "max-sm:hidden", data: { turbo_action: "advance" } %>
          <%= nav.link("/billing", current: false) { tag.b("Billing") } %>
        <% end %>
      ERB
      nav = html.at_css("nav#settings[data-slot=nav-list]")
      general, members, billing = nav.css("> ul[role=list] > li[data-slot=nav-list-item] > a[data-slot=nav-list-link]")

      assert_equal %w[lc-nav-list lc-nav-list--fill w-60], nav["class"].split
      assert_equal %w[Settings lc-nav], [ nav["aria-label"], nav["data-controller"] ]
      assert_equal [ "true", nil ], nav.at_css("> span[data-slot=nav-list-indicator]").then { |mark| [ mark["aria-hidden"], mark["data-lc-nav-target"] ] }
      assert_equal [ "/general", "page", "nav-list-link", nil ], [ general["href"], general["aria-current"], general["data-slot"], general["data-action"] ]
      assert_equal "General", general.at_css("svg[aria-hidden=true] + span[data-slot=nav-list-label]").text
      assert_nil members["aria-current"]
      assert_equal %w[max-sm:hidden advance 12], [ members["class"], members["data-turbo-action"], members.at_css("[data-slot=nav-list-count]").text ]
      assert_equal "Billing", billing.at_css("b").text
    end

    test "size: sm and equal: are classes on a horizontal row, and equal: needs the row" do
      row = ->(**options) { fragment(view.lc_nav_list(label: "Tabs", orientation: :horizontal, **options) { "" }).at_css("nav") }

      assert_equal %w[lc-nav-list lc-nav-list--horizontal lc-nav-list--fill lc-nav-list--sm lc-nav-list--equal], row.(size: :sm, equal: true)["class"].split
      assert_equal %w[lc-nav-list lc-nav-list--horizontal lc-nav-list--fill], row.()["class"].split
      assert_match(/equal: needs orientation/, assert_raises(ArgumentError) { view.lc_nav_list(label: "Tabs", equal: true) { "" } }.message)
      assert_raises(ArgumentError) { view.lc_nav_list(label: "Tabs", size: :lg) { "" } }
    end

    test "size_until: is compact below a breakpoint, slide: and scroll: are marks the controller reads" do
      row = ->(**options) { fragment(view.lc_nav_list(label: "Tabs", orientation: :horizontal, **options) { "" }).at_css("nav") }

      assert_includes row.(size_until: :md)["class"].split, "lc-nav-list--sm-until-md"
      assert_not_includes row.(size_until: :md)["class"].split, "lc-nav-list--sm"
      assert_match(/size_until: makes the row compact below a breakpoint/, assert_raises(ArgumentError) { row.(size: :sm, size_until: :md) }.message)
      assert_raises(ArgumentError) { row.(size_until: :xl) }
      assert_includes row.(slide: true)["class"].split, "lc-nav-list--slide"
      assert_nil row.()["data-lc-nav-scroll"], "keep is the default"
      assert_equal "top", row.(scroll: :top)["data-lc-nav-scroll"]
      assert_equal "false", row.(scroll: false)["data-lc-nav-scroll"]
      assert_raises(ArgumentError) { row.(scroll: :bottom) }
    end

    test "a link is current when its URL is the page's, unless current: says otherwise" do
      controller = ApplicationController.new
      controller.request = ActionDispatch::TestRequest.create("PATH_INFO" => "/members")
      links = fragment(controller.view_context.render(inline: '<%= lc_nav_list(label: "Team") do |nav| %><%= nav.link "Members", "/members" %><%= nav.link "Plans", "/plans" %><%= nav.link "Here", "/members", current: false %><% end %>')).css("a")

      assert_nil render('<%= lc_nav_list(label: "Team") do |nav| %><%= nav.link "Members", "/members" %><% end %>').at_css("a")["aria-current"], "with no request, no link is current"

      assert_equal [ "page", nil, nil ], links.map { |link| link["aria-current"] }
    end

    test "groups title a list of links in a column" do
      group = render('<%= lc_nav_list(label: "Docs") do |nav| %><%= nav.group "Account", class: "mt-2" do %><%= nav.link "Profile", "/profile", current: false %><% end %><% end %>').at_css("li[data-slot=nav-list-group]")

      assert_equal "mt-2", group["class"]
      assert_equal %w[Account true], group.at_css("> span[data-slot=nav-list-group-title]").then { |title| [ title.text, title["aria-hidden"] ] }
      assert_equal "Account", group.at_css("> ul[role=list]")["aria-label"]
      assert_equal "/profile", group.at_css("ul a")["href"]
    end

    test "a horizontal list can be underlined tabs, and a dock below a breakpoint" do
      classes = ->(**options) { fragment(view.lc_nav_list(label: "Views", **options) { |nav| nav.link("All", "/all", current: :page) }).at_css("nav")["class"].split }

      assert_equal %w[lc-nav-list lc-nav-list--horizontal lc-nav-list--underline], classes.(orientation: :horizontal, indicator: :underline)
      assert_equal %w[lc-nav-list lc-nav-list--horizontal lc-nav-list--fill lc-nav-list--dock-until-sm], classes.(orientation: :horizontal, dock_until: :sm)
      assert_equal %w[lc-nav-list lc-nav-list--horizontal lc-nav-list--fill lc-nav-list--dock], classes.(orientation: :horizontal, dock_until: false)
    end

    test "a docked nav list brings the dock's glass, and transition_name: names it for a view transition" do
      docked = fragment(view.lc_nav_list(label: "Group", orientation: :horizontal, dock_until: :sm, transition_name: "group-tabs") { |nav| nav.link("All", "/all") }).at_css("nav")
      plain = fragment(view.lc_nav_list(label: "Group", orientation: :horizontal) { |nav| nav.link("All", "/all") }).at_css("nav")

      assert_equal "lc-glass lc-glass--panel", docked.at_css("> span[data-slot=nav-list-glass][aria-hidden=true]")["class"]
      assert_equal "--_lc-transition-name: group-tabs; --_lc-nav-indicator-transition-name: group-tabs-indicator", docked["style"]
      assert_nil plain.at_css("[data-slot=nav-list-glass]")
      assert_nil plain["style"]
    end

    test "nav lists reject unknown options, links without a URL and the 0.23 names" do
      link = ->(**options) { view.lc_nav_list(label: "Views", **options) { |nav| nav.link("All", "/all", current: :page) } }

      assert_raises(ArgumentError) { link.(orientation: :grid) }
      assert_raises(ArgumentError) { link.(indicator: true) }
      assert_raises(ArgumentError) { link.(dock_until: :xl, orientation: :horizontal) }
      assert_raises(ArgumentError) { link.(dock_until: :sm) }
      assert_match(/dock: was removed in 0\.24\.0; use dock_until: with the same breakpoint, or dock_until: false/, assert_raises(ArgumentError) { link.(dock: true, orientation: :horizontal) }.message)
      assert_raises(ArgumentError) { view.lc_nav_list(label: "", orientation: :horizontal) { "" } }
      assert_raises(ArgumentError) { view.lc_nav_list(label: "Views") }
      assert_raises(ArgumentError) { view.lc_nav_list(label: "Views") { |nav| nav.link("All", nil) } }
      assert_raises(ArgumentError) { view.lc_nav_list(label: "Views") { |nav| nav.link("", "/all") } }
      assert_match(/layout: was removed in 0\.24\.0; use orientation: :horizontal/, assert_raises(ArgumentError) { link.(layout: :row) }.message)
      assert_match(/current: true was removed in 0\.24\.0; use current: :page/, assert_raises(ArgumentError) { view.lc_nav_list(label: "Views") { |nav| nav.link("All", "/all", current: true) } }.message)
    end
  end
end
