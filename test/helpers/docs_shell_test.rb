require "test_helper"

module Lostcoords::Ui
  class DocsShellTest < HelperTest
    test "the docs shell holds the sidebar, a phone menu, the page and the contents" do
      html = render(<<~ERB)
        <% contents = capture do %><nav>Contents</nav><section>Related pages</section><% end %>
        <%= lc_docs_shell navigation: tag.nav("Links"), contents:, main_attributes: { class: "max-w-4xl" } do %>Page<% end %>
      ERB
      shell = html.at_css("div.lc-docs-shell[data-slot=docs-shell]")
      sidebar = shell.at_css("> aside[data-slot=docs-shell-sidebar]")
      assert_equal "Documentation sidebar", sidebar["aria-label"]
      assert_equal "lc-scroll-keeper", sidebar["data-controller"]
      assert_equal "Links", sidebar.text

      main = shell.at_css("> main#main[tabindex='-1']")
      assert_includes main["class"].split, "max-w-4xl"
      menu = main.at_css("[data-slot=docs-shell-menu] details")
      assert_equal "Menu", menu.at_css("summary").text.strip
      assert_equal "Links", menu.at_css("nav").text
      assert_equal "Page", main.at_css("[data-slot=docs-shell-page]").text

      contents = shell.at_css("> aside[data-slot=docs-shell-contents]")
      assert_equal %w[nav section], contents.element_children.map(&:name)
      assert_equal "Related pages", contents.at_css("section").text
    end

    test "a docs shell without contents has no contents column" do
      bare = render('<%= lc_docs_shell navigation: tag.nav("Links"), menu_label: "Pages" do %>Page<% end %>')
      assert_nil bare.at_css("[data-slot=docs-shell-contents]")
      assert_equal "Pages", bare.at_css("summary").text.strip
    end

    test "the docs shell needs navigation and names its main attributes" do
      assert_raises(ArgumentError) { view.lc_docs_shell(navigation: nil) { "" } }
      assert_raises(ArgumentError) { view.lc_docs_shell(navigation: "Links") }
      error = assert_raises(ArgumentError) { view.lc_docs_shell(navigation: "Links", main: { class: "x" }) { "" } }
      assert_match(/lc_docs_shell has no main: option.*main_attributes:/, error.message)
    end
  end
end
