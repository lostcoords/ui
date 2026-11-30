require "test_helper"

module Lostcoords::Ui
  class AppHeaderTest < HelperTest
    test "the app header lays out the brand, navigation and actions" do
      html = render(<<~ERB)
        <%= lc_app_header bar: { class: "max-w-5xl" } do |header| %>
          <%= header.brand "/", label: "Home" do %>Logo<% end %>
          <%= header.nav class: "max-sm:hidden" do |nav| %><%= nav.link "Docs", "/docs", current: true %><% end %>
          <%= header.actions do %><button>Search</button><% end %>
        <% end %>
      ERB
      header = html.at_css("header.lc-app-header[data-controller=lc-app-header]")
      assert_includes header["data-action"], "scroll@window->lc-app-header#scroll"
      bar = header.at_css("[data-slot=app-header-bar]")
      assert_includes bar["class"].split, "max-w-5xl"
      assert bar.at_css(".lc-app-header__glass[aria-hidden=true]")
      assert_equal "Home", bar.at_css("a[data-slot=app-header-brand]")["aria-label"]
      nav = bar.at_css("nav[data-layout=row][data-controller=lc-nav]")
      assert_equal "Main", nav["aria-label"]
      assert_equal "page", nav.at_css("a[href='/docs']")["aria-current"]
      assert_equal "Search", bar.at_css("[data-slot=app-header-actions] button").text
      assert_raises(ArgumentError) { view.lc_app_header }
    end
  end
end
