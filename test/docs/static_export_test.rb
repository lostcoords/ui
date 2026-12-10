require "test_helper"
require "kiln/test_helper"

# Kiln fails the build on broken links, missing anchors, missing importmap modules and render errors,
# and strips CSRF tokens. This test keeps the checks specific to the docs.
class StaticExportTest < ActiveSupport::TestCase
  include Kiln::TestHelper

  test "the docs export is complete and repeatable" do
    kiln_build(repeatable: true) do |directory|
      reference = JSON.parse(directory.join("api.json").read)
      assert_equal KitComponents.all.size, reference.fetch("components").size
      assert_equal DocsBlocks.all.size, reference.fetch("blocks").size
      assert_includes directory.join("llms.txt").read, "lc_button_to"
      assert_includes Nokogiri::HTML(directory.join("installation.html").read).text, "app/assets/tailwind/application.css"
      assert_includes directory.join("starter.css").read, '@import "../builds/tailwind/lostcoords_ui.css"'
      assert_equal "Theming", Nokogiri::HTML(directory.join("theming.html").read).at_css("h1").text
      assert_equal "Performance", Nokogiri::HTML(directory.join("performance.html").read).at_css("h1").text
      assert Nokogiri::HTML(directory.join("index.html").read).at_css('head script[src="https://t.lostcoords.com/lc.js"][data-domains="ui.lostcoords.com"]'), "The export loads Umami"
      # The examples' own pages: a lazy frame's, a polled frame's and each page of the infinite list.
      examples = 2 + DocsChangelog.pages.count
      assert_equal Showcase.sections.size + 10 + DocsBlocks.all.size * 2 + examples, Dir[directory.join("**/*.html")].size

      search = JSON.parse(directory.join("search.json").read).fetch("documents")
      assert_operator search.size, :>, Showcase.sections.size
      assert search.any? { |document| document["text"].include?("lazyLoadControllersFrom") }, "Search indexes page text"
      search.each do |document|
        path, fragment = document["url"].split("#", 2)
        # Cloudflare serves /blocks from blocks.html.
        page = directory.join(path.delete_prefix("/")).then { File.extname(it).empty? ? it.sub_ext(".html") : it }
        assert page.file?, "Search links to a missing page: #{document["url"]}"
        assert Nokogiri::HTML(page.read).at_css("[id='#{fragment}']"), "Search links to a missing anchor: #{document["url"]}" if fragment
      end

      # Root-absolute, digested module URLs keep every page's tracked importmap identical, so Turbo visits never reload.
      Dir[directory.join("**/*.html")].each do |page|
        importmap = Nokogiri::HTML(File.read(page)).at_css('script[type="importmap"]') or next
        JSON.parse(importmap.content).fetch("imports").each_value do |url|
          assert_match %r{\A/assets/.+-\h{8}\.js\z}, url, "#{page} has an invalid importmap URL"
        end
      end
    end
  end
end
