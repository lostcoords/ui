require "test_helper"

module Lostcoords::Ui
  class DocsShellTest < HelperTest
    test "the docs shell holds the sidebar, a phone menu, the page and the contents" do
      html = render('<%= lc_docs_shell navigation: tag.nav("Links"), contents: tag.nav("Contents"), main: { class: "max-w-4xl" } do %>Page<% end %>')
      shell = html.at_css("[data-slot=docs-shell]")
      sidebar = shell.at_css("aside[data-slot=docs-shell-sidebar]")
      assert_equal "Documentation sidebar", sidebar["aria-label"]
      assert_equal "lc-scroll-keeper", sidebar["data-controller"]
      main = shell.at_css("main#main")
      assert_includes main["class"].split, "max-w-4xl"
      assert_equal "Menu", main.at_css("details summary").text
      assert_equal "Links", main.at_css("details nav").text
      assert_includes main.text, "Page"
      assert_equal "Contents", shell.at_css("aside[data-slot=docs-shell-contents]").text

      bare = render('<%= lc_docs_shell navigation: tag.nav("Links") do %>Page<% end %>')
      assert_nil bare.at_css("[data-slot=docs-shell-contents]")
      assert_raises(ArgumentError) { view.lc_docs_shell(navigation: nil) { "" } }
    end
  end
end
