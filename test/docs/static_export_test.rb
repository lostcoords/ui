require "test_helper"
require "kiln/test_helper"

# Kiln fails the build on broken links, missing anchors, missing importmap modules and render errors,
# and strips CSRF tokens. This test keeps the checks specific to the docs.
class StaticExportTest < ActiveSupport::TestCase
  include Kiln::TestHelper

  # Modules no docs page loads, each with the reason.
  UNPRELOADED_MODULES = {
    "controllers/lc_snap_sheet_controller" => "no docs page renders a snap sheet"
  }.freeze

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
      { "forms" => "Forms", "requests" => "Requests", "turbo" => "Turbo", "testing" => "Testing your app" }.each do |page, title|
        assert_equal title, Nokogiri::HTML(directory.join("#{page}.html").read).at_css("h1").text
      end
      assert_equal "Browser support", Nokogiri::HTML(directory.join("browser-support.html").read).at_css("h1").text
      assert Nokogiri::HTML(directory.join("index.html").read).at_css('head script[src="https://t.lostcoords.com/lc.js"][data-domains="ui.lostcoords.com"]'), "The export loads Umami"
      # The examples' own pages: a lazy frame's, a polled frame's and each page of the infinite list.
      examples = 2 + DocsChangelog.pages.count
      assert_equal Showcase.sections.size + 15 + DocsBlocks.all.size * 2 + examples + DocsStress::UNITS.size, Dir[directory.join("**/*.html")].size
      # The stress pages are for the performance spec, not for readers.
      sitemap = directory.join("sitemap.xml").read
      assert_not_includes sitemap, "/stress/"
      search_urls = JSON.parse(directory.join("search.json").read).fetch("documents").map { it["url"] }
      assert_empty search_urls.grep(%r{/stress/})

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
      modules = {}
      preloaded = Set.new
      Dir[directory.join("**/*.html")].each do |page|
        html = Nokogiri::HTML(File.read(page))
        importmap = html.at_css('script[type="importmap"]') or next
        JSON.parse(importmap.content).fetch("imports").each do |name, url|
          assert_match %r{\A/assets/.+-\h{8}\.js\z}, url, "#{page} has an invalid importmap URL"
          modules[url] = name
        end
        html.css("script[data-modules]").each { |script| preloaded.merge(script["data-modules"].split) }
        html.css("template[data-lc-preload-modules]").each { |list| preloaded.merge(list["data-lc-preload-modules"].split) }
      end

      # A module no page preloads arrives one round trip after the module that imports it: the
      # module graph can't read its import, or it is a controller no page renders.
      assert_equal UNPRELOADED_MODULES.keys.sort, modules.except(*preloaded).values.sort, "Modules no docs page preloads (lc_module_preload_tags, lc_controller_preload_tags)"
    end
  end
end
