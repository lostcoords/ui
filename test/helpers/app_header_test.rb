require "test_helper"

module Lostcoords::Ui
  class AppHeaderTest < HelperTest
    test "the app header lays out its start, navigation, actions and anything else in a bar over glass" do
      html = render(<<~ERB)
        <%= lc_app_header(id: "top", class: "print:hidden", bar_attributes: { class: "max-w-5xl" }) do |header| %>
          <%= header.start(class: "gap-1") do %><a href="/">Studio</a><% end %>
          <b>Between</b>
          <%= header.nav(class: "max-sm:hidden") do |nav| %><%= nav.link "Overview", "/", current: true %><% end %>
          <%= header.actions do %><button>Account</button><% end %>
        <% end %>
      ERB
      header = html.at_css("header#top[data-slot=app-header]")
      bar = header.at_css("> div[data-slot=app-header-bar]")

      assert_equal %w[lc-app-header print:hidden], header["class"].split
      assert_equal %w[lc-app-header scroll@window->lc-app-header#scroll:passive], [ header["data-controller"], header["data-action"] ]
      assert_equal "max-w-5xl", bar["class"]
      assert_equal %w[span div b nav div], bar.element_children.map(&:name)
      assert_equal %w[lc-glass\ lc-glass--thick true], bar.at_css("> span[data-slot=app-header-glass]").then { |glass| [ glass["class"], glass["aria-hidden"] ] }
      assert_equal %w[gap-1 Studio], bar.at_css("[data-slot=app-header-start]").then { |start| [ start["class"], start.at_css("a").text ] }
      nav = bar.at_css("nav[data-slot=nav-list]")
      assert_equal %w[Main lc-nav-list--row max-sm:hidden], [ nav["aria-label"], *nav["class"].split.values_at(1, -1) ]
      assert_equal "Account", bar.at_css("[data-slot=app-header-actions] button").text
      assert_equal "メイン", I18n.with_locale(:ja) { render('<%= lc_app_header do |header| %><%= header.nav do |nav| %><%= nav.link "A", "/a", current: false %><% end %><% end %>').at_css("nav")["aria-label"] }
      assert_raises(ArgumentError) { view.lc_app_header }
      assert_match(/bar: takes no hash; a part's attributes are bar_attributes:/, assert_raises(ArgumentError) { view.lc_app_header(bar: { class: "x" }) { "" } }.message)
    end

    test "glass: picks the scrolled bar's glass" do
      assert_equal "lc-glass lc-glass--thick", render('<%= lc_app_header { "x" } %>').at_css("[data-slot=app-header-glass]")["class"]
      assert_equal "lc-glass lc-glass--bar", render('<%= lc_app_header(glass: :bar) { "x" } %>').at_css("[data-slot=app-header-glass]")["class"]
      assert_raises(ArgumentError) { view.lc_app_header(glass: :frosted) { "x" } }
    end

    test "transition_name: names the header only while a view transition runs" do
      header = render('<%= lc_app_header(transition_name: "site-nav") { "x" } %>').at_css("header")

      assert_equal "--_lc-transition-name: site-nav", header["style"]
      assert_raises(ArgumentError) { view.lc_app_header(transition_name: "") { "x" } }
    end
  end
end
