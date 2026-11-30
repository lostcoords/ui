require "test_helper"

module Lostcoords::Ui
  class ProseTest < HelperTest
    test "prose links its headings that have ids" do
      html = fragment(view.lc_prose(anchors: true) { '<h2 id="start">Start <code>x</code></h2><h3>No id</h3><p>Text</p>'.html_safe })
      link = html.at_css("h2#start.lc-anchor-target > a.lc-anchor[href='#start']")
      assert_equal "Start x", link.text
      assert_nil html.at_css("h3 a")

      plain = fragment(view.lc_prose { '<h2 id="start">Start</h2>'.html_safe })
      assert_nil plain.at_css("a")
    end

    test "reading wrappers capture escaped markup and preserve native attributes" do
      html = view.lc_prose(id: "guide", lang: "ja", class: [ "mx-auto", { "w-full" => true } ], aria: { labelledby: "title" }) do
        view.tag.p("<script> & text")
      end
      prose = fragment(html).at_css("#guide")

      assert_equal "ja", prose["lang"]
      assert_equal "title", prose["aria-labelledby"]
      assert_includes prose["class"].split, "prose"
      assert_includes prose["class"].split, "lc-prose"
      assert_includes prose["class"].split, "mx-auto"
      assert_includes prose["class"].split, "w-full"
      assert_equal "<script> & text", prose.at_css("p").text
      assert_nil prose.at_css("script")
    end

    test "reading wrappers retain the plugin escape hatch for interactive content" do
      html = view.lc_prose do
        view.tag.div(class: "not-prose") { view.lc_button("Continue") }
      end

      assert_equal "Continue", fragment(html).at_css(".lc-prose .not-prose button").text
    end

    test "reading size measure and leading allow ordinary utility overrides" do
      prose = fragment(view.lc_prose(class: "max-w-none text-lg leading-relaxed") { "Text" }).at_css("div")

      assert_includes prose["class"].split, "max-w-none"
      assert_includes prose["class"].split, "text-lg"
      assert_includes prose["class"].split, "leading-relaxed"
      assert_not_includes prose["class"], "--lc-reading-measure"
      assert_not_includes prose["class"], "--lc-reading-size"
      assert_not_includes prose["class"], "--lc-reading-leading"
    end
  end
end
