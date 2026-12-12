require "test_helper"
require "rails/generators"
require "rails/generators/test_case"
require "generators/lostcoords_ui/agents/agents_generator"
require "lostcoords/ui/test/agents_assertions"

# bin/rails g lostcoords_ui:agents and the block it keeps in an app's AGENTS.md.
class AgentsTest < Rails::Generators::TestCase
  include Lostcoords::Ui::Test::AgentsAssertions

  tests LostcoordsUi::Generators::AgentsGenerator
  destination Rails.root.join("tmp/generators/agents")
  setup :prepare_destination

  README = File.read(File.expand_path("../README.md", __dir__))
  AGENTS = Lostcoords::Ui::Agents
  VERSION_LINE = "<!-- lostcoords-ui #{Lostcoords::Ui::VERSION}: generated".freeze

  test "bin/rails g lostcoords_ui:agents finds the generator" do
    assert_equal LostcoordsUi::Generators::AgentsGenerator, Rails::Generators.find_by_namespace("lostcoords_ui:agents")
  end

  test "it writes AGENTS.md with the block when the app has none" do
    run_generator
    assert_file "AGENTS.md", AGENTS.block
    assert_lc_agents(root: destination_root)
  end

  test "it replaces only the block, and a second run changes nothing" do
    old = AGENTS.block.sub(VERSION_LINE, "<!-- lostcoords-ui 0.23.0: generated").sub("lc_button", "lc_old_button")
    File.write(File.join(destination_root, "AGENTS.md"), "# App\n\nOur rules.\n\n#{old}\n## Deploys\n\nWith Kamal.\n")
    run_generator
    first = File.read(File.join(destination_root, "AGENTS.md"))
    assert_equal "# App\n\nOur rules.\n\n#{AGENTS.block}\n## Deploys\n\nWith Kamal.\n", first
    run_generator
    assert_equal first, File.read(File.join(destination_root, "AGENTS.md"))
  end

  test "it adds the block after what AGENTS.md already says" do
    File.write(File.join(destination_root, "AGENTS.md"), "# App\n\nOur rules.\n")
    run_generator
    assert_file "AGENTS.md", "# App\n\nOur rules.\n\n#{AGENTS.block}"
  end

  test "the block fits in 8 KB and opens with where the installed version's docs are" do
    assert_operator AGENTS.block.bytesize, :<=, 8_000
    assert_match %r{\A<!-- lostcoords-ui #{Regexp.escape(Lostcoords::Ui::VERSION)}: .*-->\n\n## lostcoords-ui .*\n\nIMPORTANT: Prefer retrieval-led reasoning}, AGENTS.block
    assert_includes AGENTS.block, "$(bundle info --path lostcoords-ui)/doc/components/<id>.md"
    assert AGENTS.block.end_with?("<!-- /lostcoords-ui -->\n")
  end

  test "the block's rules are the README's, each in full without its link" do
    numbered = README[/^## The rules\n(.*?)^## /m, 1].scan(/^(\d+)\. /).flatten
    assert_equal (1..11).map(&:to_s), numbered
    assert_equal numbered.map { "#{it}. **" }, AGENTS.rules.map { it[/\A\d+\. \*\*/] }
    AGENTS.rules.each do |rule|
      refute_match(/\]\(|\n/, rule)
      assert_includes AGENTS.block, "\n#{rule}\n"
      assert_includes README.gsub(/\s*\(\[[^\]]+\]\([^)]+\)\)/, "").gsub(/\s+/, " "), rule
    end
  end

  test "the block's options are the README's option vocabulary" do
    vocabulary = README[/^## Option vocabulary\n(.*?)^## /m, 1]
    options = AGENTS.block[/^### Options\n(.*?)^### /m, 1]
    names = options.scan(/`(\w+:)`/).flatten.uniq
    assert_operator names.size, :>=, 15
    assert_equal [], names.reject { vocabulary.include?("`#{it}`") }, "the block names an option the README's vocabulary doesn't"
  end

  test "the index names every component file with each helper it documents, and every guide" do
    index = AGENTS.block[/^### Docs index\n(.*)/m, 1]
    listed = index.scan(/^\|(\w+):(lc_[\w,]+)$/).to_h { |file, helpers| [ file.to_sym, helpers.split(",").map(&:to_sym) ] }
    assert_equal Showcase.sections.to_h { [ it.id, it.components ] }, listed
    assert_equal DocsGuides::ALL.map { "#{it.slug}.md" }.sort, index[/^\|guides:\{(.*)\}$/, 1].split(",").sort
  end

  test "assert_lc_agents fails without the block or with another version's, naming the generator" do
    assert_lc_agents_fails "AGENTS.md has no lostcoords-ui block: run bin/rails g lostcoords_ui:agents"
    File.write(File.join(destination_root, "AGENTS.md"), "# App\n")
    assert_lc_agents_fails "AGENTS.md has no lostcoords-ui block: run bin/rails g lostcoords_ui:agents"
    File.write(File.join(destination_root, "AGENTS.md"), AGENTS.block.sub(VERSION_LINE, "<!-- lostcoords-ui 0.23.0: generated"))
    assert_lc_agents_fails "AGENTS.md's lostcoords-ui block is from 0.23.0, and #{Lostcoords::Ui::VERSION} is installed: run bin/rails g lostcoords_ui:agents"
  end

  private
    def assert_lc_agents_fails(message)
      error = assert_raises(Minitest::Assertion) { assert_lc_agents(root: destination_root) }
      assert_equal message, error.message
    end
end
