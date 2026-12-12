require "test_helper"

# The Markdown the gem ships in doc/, llms.txt and llms-full.txt: written from the docs' own
# sources, kept up to date, and in the gem.
class MarkdownTest < ActionDispatch::IntegrationTest
  test "doc/ is what bin/rails docs:markdown writes" do
    stale = DocsMarkdown.stale
    assert_empty stale, "doc/ is stale; run bin/rails docs:markdown (#{stale.join(", ")})"
  end

  test "the gem ships doc/" do
    spec = Gem::Specification.load(Lostcoords::Ui::Engine.root.join("lostcoords-ui.gemspec").to_s)
    assert_equal DocsMarkdown.files.keys.sort, spec.files.grep(%r{\Adoc/}).map { it.delete_prefix("doc/") }.sort
  end

  test "each guide and component page has one file, at its address" do
    files = DocsMarkdown.files
    assert_equal DocsGuides::ALL.map { "guides/#{it.slug}.md" }.sort, files.keys.grep(%r{\Aguides/}).sort
    assert_equal Showcase.sections.map { "components/#{it.id}.md" }.sort, files.keys.grep(%r{\Acomponents/}).sort
    files.each do |path, body|
      assert body.start_with?("# "), "#{path} starts with its title"
      refute_match(/\n{3,}/, body, path)
    end
    assert_includes files.fetch("guides/forms.md"), "## Live validation"
    assert_includes files.fetch("guides/forms.md"), "```erb\n<%= lc_form_with"
    dialog = files.fetch("components/dialog.md")
    assert_includes dialog, "- `edge:` (:start, :end)"
    assert_includes dialog, "Events: `lc-dialog:close`, `lc-dialog:open`"
    assert_includes dialog, "- `Escape`:"

    get "/doc/components/copy_button.md"
    assert_response :success
    assert_equal "text/markdown", response.media_type
    assert_equal files.fetch("components/copy_button.md"), response.body
  end

  test "llms.txt is a short index, and llms-full.txt has every page with each example once" do
    get "/llms.txt"
    index = response.body
    assert_operator index.bytesize, :<, 8_000
    DocsGuides::ALL.each { assert_includes index, "[#{it.title}](doc/guides/#{it.slug}.md)" }
    Showcase.sections.each { assert_includes index, "[#{it.title}](doc/components/#{it.id}.md)" }
    Showcase.sections.each { |section| section.components.each { assert_includes index, it.to_s } unless section.components == [ :"lc_#{section.id}" ] }

    get "/llms-full.txt"
    assert_response :success
    full = response.body
    DocsMarkdown.files.each_value { assert_includes full, it }
    examples = full.scan(/^```erb\n(.*?)^```$/m).flatten.map(&:strip)
    repeated = examples.tally.select { |_, count| count > 1 }.keys.select { it.start_with?("<%= lc_") && it.lines.size > 1 }
    assert_empty repeated, "an example appears twice in llms-full.txt"
  end

  test "the Turbo guide's JavaScript table lists the modules the contract publishes" do
    assert_equal Lostcoords::Ui::Contract.to_h[:javascript].keys.sort, DocsTurbo::JAVASCRIPT.keys.sort
    Lostcoords::Ui::Contract.to_h[:javascript].each do |name, exports|
      exports.each { assert_includes DocsTurbo::JAVASCRIPT.fetch(name), it, "#{name} names #{it}" }
    end
  end
end
