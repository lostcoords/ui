require "test_helper"

# The browser support guide lists every feature above the floor the kit's code checks for, read from
# the code, so a new @supports guard, enhancement or script check fails here until the guide says
# what a person sees without it.
class BrowserSupportTest < ActionDispatch::IntegrationTest
  ROOT = Lostcoords::Ui::Engine.root
  STYLESHEETS = ROOT.glob("app/assets/tailwind/**/*.css")
  SCRIPTS = ROOT.glob("app/javascript/lostcoords/ui/**/*.js")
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

  test "the guide's floor is the one bin/house-rules enforces" do
    floor = ROOT.join("bin/house-rules").read[/The browser floor is (.+?)\. /, 1]
    assert_equal DocsBrowserSupport::FLOOR.map { |browser, version| "#{browser} #{version}" }.join(", "), floor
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

    # bin/house-rules' ABOVE_THE_BROWSER_FLOOR, which names each feature it finds unguarded.
    def house_rules_floor
      list = ROOT.join("bin/house-rules").read[/^ABOVE_THE_BROWSER_FLOOR = \{\n(.*?)^\}/m, 1]
      list.scan(%r{^\s*"([^"]+)" => /(.+)/,?$}).to_h { |feature, pattern| [ feature, Regexp.new(pattern) ] }
    end
end
