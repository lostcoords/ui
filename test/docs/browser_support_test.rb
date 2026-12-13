require "test_helper"

# The browser support guide lists every feature above the floor the kit's code checks for, read from
# the code, so a new @supports guard, enhancement or script check fails here until the guide says
# what a person sees without it.
class BrowserSupportTest < ActionDispatch::IntegrationTest
  ROOT = Lostcoords::Ui::Engine.root
  STYLESHEETS = ROOT.glob("{app/assets/tailwind,packages/ui/css}/**/*.css")
  SCRIPTS = ROOT.glob("packages/ui/js/**/*.js")
  # One parenthesised condition, a level of parentheses deep inside: (animation-timeline: scroll()).
  CONDITION = /\(\s*([a-z-]+\s*:\s*(?:[^()]|\([^()]*\))*?)\s*\)/

  test "the guide names every feature above the floor the kit checks for, and nothing it no longer uses" do
    listed = DocsBrowserSupport::FEATURES.flat_map(&:guards)
    found = guards

    assert_empty found.keys - listed, "Guards in the kit that the browser support guide doesn't list; add each to a feature in DocsBrowserSupport: #{(found.keys - listed).map { "#{it} (#{found[it].join(', ')})" }.join('; ')}"
    assert_empty listed - found.keys, "DocsBrowserSupport lists guards the kit no longer has"
    sources = (STYLESHEETS + SCRIPTS).map(&:read).join("\n")
    DocsBrowserSupport::FEATURES.flat_map(&:uses).each { |use| assert_includes sources, use, "DocsBrowserSupport lists #{use}, which the kit no longer writes" }
    assert_equal DocsBrowserSupport::FEATURES.map(&:id).uniq, DocsBrowserSupport::FEATURES.map(&:id)
  end

  test "the guide's floor is the one test/house_rules.rb enforces" do
    house_rules = ROOT.join("test/house_rules.rb").read
    assert_includes house_rules, %(require_relative "../lib/lostcoords/ui/browsers")
    assert_equal "Lostcoords::Ui::BROWSERS", house_rules[/The browser floor is (\S+)/, 1]
    assert_equal Lostcoords::Ui::BROWSERS.slice(:safari, :chrome, :firefox).transform_keys { it.to_s.capitalize }.transform_values(&:to_s), DocsBrowserSupport::FLOOR
  end

  # A floor written out by hand goes stale when the floor moves, as "Firefox 121" did.
  test "every place that states the floor states Lostcoords::Ui::BROWSERS" do
    texts = FLOOR_SOURCES.to_h { |path| [ path, ROOT.join(path).read ] }
    [ installation_path, browser_support_path, "/llms.txt", "/api.json", "/contract.json" ].each do |path|
      get path
      assert_response :success
      texts[path] = response.media_type == "text/html" ? Nokogiri::HTML(response.body).text : response.body
    end

    stated = texts.flat_map { |path, text| floor_statements(text.squish).map { [ path, *it ] } }
    assert_operator stated.map(&:first).uniq.size, :>=, 6, "The floor is no longer stated where it was: #{stated.map(&:first).uniq}"
    stated.each do |path, browser, version|
      assert_equal Lostcoords::Ui::BROWSERS.fetch(browser).to_s, version, "#{path} states #{browser} #{version} as the floor, but Lostcoords::Ui::BROWSERS says #{Lostcoords::Ui::BROWSERS[browser]}"
    end
    texts.each { |path, text| refute_match(/\b1\d\d\+/, text, "#{path} writes a floor as N+; write the version and later") }
    assert_equal Lostcoords::Ui::BROWSERS.as_json, JSON.parse(texts["/api.json"])["browsers"]
    assert_includes texts["README.md"].squish, "also lets in #{DocsInstallation.modern_lets_through.to_sentence(last_word_connector: " and ")}, which the kit doesn't support"
  end

  test "each feature the guide lists is above the floor in at least one browser" do
    DocsBrowserSupport::FEATURES.each do |feature|
      above = DocsBrowserSupport::FLOOR.select do |browser, floor|
        since = feature.since[/#{browser} (\d+(?:\.\d+)?)/, 1]
        since.nil? || Gem::Version.new(since) > Gem::Version.new(floor)
      end
      assert_predicate above, :any?, "#{feature.name} (#{feature.since}) is in every browser at the floor; take it off the guide and drop its guards"
    end
  end

  test "the guide shows the floor and each feature, with where it works and what a person sees without it" do
    get browser_support_path

    assert_response :success
    assert_select "h1", "Browser support"
    DocsBrowserSupport::FLOOR.each { |browser, version| assert_select "#floor", text: /#{browser} #{Regexp.escape(version)}/ }
    DocsBrowserSupport::FEATURES.each do |feature|
      assert_select "#features [id=?]", feature.id do
        assert_select "*", text: /#{Regexp.escape(feature.since)}/
        assert_select "*", text: /#{Regexp.escape(feature.without.first(40))}/
      end
    end
  end

  private
    # The files that may state the floor in words or as allow_browser's hash.
    FLOOR_SOURCES = [ "README.md", "test/house_rules.rb", "lib/lostcoords/ui/browsers.rb", *ROOT.glob("test/dummy/app/**/*.{rb,erb}").map { it.relative_path_from(ROOT).to_s } ].freeze

    # [browser, version] for each "Safari 17.5, Chrome 122, Firefox 128" (or with "and"), each
    # "Firefox 128 and later" and each "firefox: 128" (allow_browser's hash, or the contract's JSON).
    def floor_statements(text)
      text.scan(/Safari (\d+(?:\.\d+)?),? Chrome (\d+),?(?: and)? Firefox (\d+)/).flat_map { |safari, chrome, firefox| [ [ :safari, safari ], [ :chrome, chrome ], [ :firefox, firefox ] ] } +
        text.scan(/(Safari|Chrome|Firefox|Opera) (\d+(?:\.\d+)?) and later/).map { |browser, version| [ browser.downcase.to_sym, version ] } +
        text.scan(/"?(safari|chrome|firefox|opera)"?: (\d+(?:\.\d+)?)/).map { |browser, version| [ browser.to_sym, version ] }
    end

    # Each check the kit's code makes before it uses a feature, with where it is.
    def guards
      found = Hash.new { |hash, key| hash[key] = [] }
      floor = house_rules_floor
      STYLESHEETS.each do |path|
        name = path.relative_path_from(ROOT).to_s
        path.readlines(chomp: true).each_with_index do |line, index|
          at = "#{name}:#{index + 1}"
          line.scan(/@supports\b([^{]*)/).flatten.each { |prelude| prelude.scan(CONDITION).flatten.each { found[it.squish] << at } }
          found[line[/([a-z-]+\s*:[^;]+);/, 1].squish] << at if line.include?("browser-compat: enhancement")
          floor.each { |feature, pattern| found[feature] << at if line.match?(pattern) }
        end
      end
      SCRIPTS.each do |path|
        name = path.relative_path_from(ROOT).to_s
        path.readlines(chomp: true).each_with_index do |line, index|
          code = line.sub(%r{\s*//.*\z}, "")
          at = "#{name}:#{index + 1}"
          code.scan(/CSS\.supports\(\s*"([^"]+)"(?:\s*,\s*"([^"]+)")?\s*\)/) { |first, second| found[second ? "#{first}: #{second}" : first] << at }
          code.scan(/"(\w+)" in ([\w.]+)/) { |property, owner| found["#{property} in #{owner}"] << at }
          code.scan(/typeof ([\w.]+) [!=]== "(?:undefined|function)"/) { |(name)| found[name] << at }
          # A method the browser may lack, tested before it is called: `|| !document.startViewTransition)`.
          code.scan(/!(document\.[a-z]+[A-Z]\w*)\s*\)/) { |(name)| found[name] << at }
          code.scan(/\b(window\.[A-Z]\w+)\s*&&/) { |(name)| found[name] << at }
        end
      end
      found
    end

    # test/house_rules.rb' ABOVE_THE_BROWSER_FLOOR, which names each feature it finds unguarded.
    def house_rules_floor
      list = ROOT.join("test/house_rules.rb").read[/^ABOVE_THE_BROWSER_FLOOR = \{\n(.*?)^\}/m, 1]
      list.scan(%r{^\s*"([^"]+)" => /(.+)/,?$}).to_h { |feature, pattern| [ feature, Regexp.new(pattern) ] }
    end
end
