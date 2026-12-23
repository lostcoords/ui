require "test_helper"
require "kiln/test_helper"

# Kiln fails the build on broken links, missing anchors, missing importmap modules and render errors,
# and strips CSRF tokens. This test keeps the checks specific to the docs.
class StaticExportTest < ActiveSupport::TestCase
  include Kiln::TestHelper

  # Modules no docs page loads, each with the reason.
  # Modules no docs page loads, with why.
  UNPRELOADED_MODULES = {
    "lostcoords/ui/helpers/autofocus" => "focus_on_load: would take focus from the docs page that showed it",
    "lostcoords/ui/helpers/stream_sync" => "the docs have no Action Cable server, so no page renders a stream source",
    "lostcoords/ui/helpers/hosts/turbo/stream_sync" => "the docs have no Action Cable server, so no page renders a stream source",
    "lostcoords/ui/helpers/hosts/htmx/autosubmit" => "the htmx host's, which a Turbo page never loads",
    "lostcoords/ui/helpers/hosts/htmx/dialog_openers" => "the htmx host's, which a Turbo page never loads",
    "lostcoords/ui/helpers/hosts/htmx/lazy_frame" => "the htmx host's, which a Turbo page never loads",
    "lostcoords/ui/helpers/hosts/htmx/modal_frame" => "the htmx host's, which a Turbo page never loads",
    "lostcoords/ui/helpers/hosts/htmx/optimistic" => "the htmx host's, which a Turbo page never loads",
    "lostcoords/ui/helpers/hosts/htmx/poll" => "the htmx host's, which a Turbo page never loads",
    "lostcoords/ui/helpers/hosts/htmx/remote_dialog" => "the htmx host's, which a Turbo page never loads",
    "lostcoords/ui/helpers/hosts/htmx/requests" => "the htmx host's, which a Turbo page never loads",
    "lostcoords/ui/helpers/hosts/htmx/submissions" => "the htmx host's, which a Turbo page never loads",
    "lostcoords/ui/helpers/hosts/htmx/stream_sync" => "the htmx host's, which a Turbo page never loads",
    "lostcoords/ui/helpers/hosts/htmx/unsaved" => "the htmx host's, which a Turbo page never loads"
  }.freeze

  test "the docs export is complete and repeatable" do
    kiln_build(repeatable: true) do |directory|
      reference = JSON.parse(directory.join("api.json").read)
      assert_equal KitComponents.all.size, reference.fetch("components").size
      assert_includes directory.join("llms.txt").read, "lc_button_to"
      assert_includes directory.join("llms-rails.txt").read, "## lc_button_to"
      assert_includes directory.join("llms-typescript.txt").read, "LcButtonTo"
      assert_includes directory.join("_redirects").read, "/llms-full.txt /llms-rails.txt 301"
      assert_equal DocsMarkdown.file("guides/forms.md"), directory.join("doc/guides/forms.md").read
      assert_includes Nokogiri::HTML(directory.join("installation.html").read).text, "app/assets/tailwind/application.css"
      assert_includes directory.join("starter.css").read, '@import "../builds/tailwind/lostcoords_ui.css"'
      DocsGuides::ALL.each do |guide|
        assert_equal guide.title, Nokogiri::HTML(directory.join("#{guide.slug}.html").read).at_css("h1").text
      end
      assert Nokogiri::HTML(directory.join("index.html").read).at_css('head script[src="https://t.lostcoords.com/lc.js"][data-domains="ui.lostcoords.com"]'), "The export loads Umami"
      # The examples' own pages: a lazy frame's, a polled frame's, the modal frame's dialog, the
      # items a menu loads, the field a focus_on_load: example loads and each page of the infinite list.
      # The expense editor also fetches a page of payers.
      assert Nokogiri::HTML(directory.join("combobox/payers.html").read).at_css("#dinner-member-results [role=option]")
      examples = 7 + DocsChangelog.pages.count
      # Five fixed pages, and a page per guide.
      assert_equal Showcase.sections.size + 5 + DocsGuides::ALL.size + FixturesController::PAGES.size + examples + DocsStress::UNITS.size, Dir[directory.join("**/*.html")].size
      # The old tokens page is a redirect, not a copy of the theming guide.
      assert_includes directory.join("_redirects").read, "/tokens /theming 301"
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
        # Cloudflare serves /theming from theming.html.
        page = directory.join(path.delete_prefix("/")).then { File.extname(it).empty? ? it.sub_ext(".html") : it }
        assert page.file?, "Search links to a missing page: #{document["url"]}"
        assert Nokogiri::HTML(page.read).at_css("[id='#{fragment}']"), "Search links to a missing anchor: #{document["url"]}" if fragment
      end

      # A Ruby true or false that reaches safe_join renders as a word: 0.22.0's lc_search put "false" in
      # every panel without history: (the docs' own header search on every page). Code samples and the
      # API tables' default column show the words on purpose.
      stray = Dir[directory.join("**/*.html")].flat_map do |page|
        html = Nokogiri::HTML5(File.read(page))
        html.css("pre, code, script, style, template, textarea, td.font-mono").each(&:remove)
        html.xpath("//text()").select { it.text.strip.match?(/\A(?:true|false)\z/) }.map { "#{File.basename(page)}: <#{it.parent.name}> #{it.text.strip}" }
      end
      assert_empty stray.uniq, "A boolean rendered as text"

      # Root-absolute, digested module URLs keep every page's tracked importmap identical, so Turbo visits never reload.
      modules = {}
      preloaded = Set.new
      Dir[directory.join("**/*.html")].each do |page|
        html = Nokogiri::HTML(File.read(page))
        # Preview IDs share the page with the example wrappers and code blocks.
        if page.start_with?("#{directory}/components/")
          ids = html.css("[id]").map { it["id"] }.tally
          controls = html.css("[aria-controls]").flat_map { it["aria-controls"].split }
          assert_empty ids.select { |_id, count| count > 1 }, "#{page} repeats IDs"
          assert_empty controls - ids.keys, "#{page} has missing aria-controls targets"
        end
        importmap = html.at_css('script[type="importmap"]') or next
        JSON.parse(importmap.content).fetch("imports").each do |name, url|
          assert_match %r{\A/assets/.+-\h{8}\.js\z}, url, "#{page} has an invalid importmap URL"
          modules[url] = name
        end
        html.css("[data-lc-preload-modules]").each { |list| preloaded.merge(list["data-lc-preload-modules"].split) }
      end

      # A module no page preloads arrives one round trip after the module that imports it: the
      # module graph can't read its import, or it is a controller no page renders.
      assert_equal UNPRELOADED_MODULES.keys.sort, modules.except(*preloaded).values.sort, "Modules no docs page preloads (lc_module_preload_tags, lc_controller_preload_tags)"
    end
  end
end
