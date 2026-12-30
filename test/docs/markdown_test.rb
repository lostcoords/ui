require "test_helper"

# The Markdown the gem ships in doc/, llms.txt, llms-rails.txt and llms-typescript.txt: written from the docs' own
# sources, kept up to date, and in the gem.
class MarkdownTest < ActionDispatch::IntegrationTest
  include DocsPages

  test "the gem ships doc/" do
    spec = Gem::Specification.load(Lostcoords::Ui::Engine.root.join("lostcoords-ui.gemspec").to_s)
    assert_equal (DocsMarkdown.files.keys + %w[agents/rails.md agents/typescript.md]).sort, spec.files.grep(%r{\Adoc/}).map { it.delete_prefix("doc/") }.sort
  end

  test "each guide and component page has one file, at its address" do
    files = DocsMarkdown.files
    assert_equal DocsGuides::ALL.map { "guides/#{it.slug}.md" }.sort, files.keys.grep(%r{\Aguides/}).sort
    assert_equal Showcase.sections.map { "components/#{it.id}.md" }.sort, files.keys.grep(%r{\Acomponents/}).sort
    files.each do |path, body|
      assert body.start_with?("# "), "#{path} starts with its title"
      refute_match(/\n{3,}/, body, path)
      refute_match(/^ +```:/, body, "Option text breaks a closing code fence in #{path}")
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

  test "llms.txt is a short index, and each host's file has every page with each example once" do
    get "/llms.txt"
    index = response.body
    # About 9.5 KB with 0.26.1's Image page: each component page adds its line.
    assert_operator index.bytesize, :<, 9_700
    DocsGuides::ALL.each { assert_includes index, "[#{it.title}](doc/guides/#{it.slug}.md)" }
    Showcase.sections.each { assert_includes index, "[#{it.title}](doc/components/#{it.id}.md)" }
    Showcase.sections.each { |section| section.components.each { assert_includes index, it.to_s } unless section.components == [ :"lc_#{section.id}" ] }
    assert_includes index, "llms-rails.txt"
    assert_includes index, "llms-typescript.txt"

    get "/llms-rails.txt"
    assert_response :success
    rails = response.body
    get "/llms-typescript.txt"
    typescript = response.body

    assert_includes rails, "```erb\n<%= lc_form_with"
    assert_includes typescript, "```tsx"
    # Guides still hold some code that is shared; a component page has each host's code in its file alone.
    reference = DocsReference.components.index_by { it[:name] }
    refute_includes DocsMarkdown.component(Showcase.sections.find { it.id == :button }, reference, :rails), "```tsx"
    refute_includes DocsMarkdown.component(Showcase.sections.find { it.id == :button }, DocsReference.components.index_by { it[:name] }, :typescript), "```erb"
    refute_match(/^(Rails|TypeScript):$/, rails + typescript, "a host's file has no host labels")
    examples = rails.scan(/^```erb\n(.*?)^```$/m).flatten.map(&:strip)
    repeated = examples.tally.select { |_, count| count > 1 }.keys.select { it.start_with?("<%= lc_") && it.lines.size > 1 }
    assert_empty repeated, "an example appears twice in llms-rails.txt"
  end

  test "the bundled examples show page layouts and stretched card links for both hosts" do
    foundations = DocsMarkdown.file("components/foundations.md")
    assert_includes foundations, "Text styles:"
    assert_includes foundations, "<%= lc_page layout: :dashboard"
    assert_includes foundations, '<LcPage layout="dashboard"'
    card = DocsMarkdown.file("components/card.md")
    assert_includes card, "Compact:"
    assert_match(/<%= lc_link .*stretch: true/, card)
    assert_match(/<LcLink .*stretch>/, card)
  end

  test "the bundled expense workflows include both renderers and the app controllers" do
    group = DocsMarkdown.file("components/list_group.md")
    assert_includes group, '<%= lc_combobox id: "dinner-member"'
    assert_includes group, '<LcCombobox id="dinner-member"'
    assert_includes group, "expense_editor_controller.js"
    assert_includes group, "expense_split_controller.js"
    assert_includes group, "expense-split#undo"
  end

  test "a file of both hosts labels each host's code" do
    button = DocsMarkdown.files.fetch("components/button.md")
    assert_match(/^Rails:\n\n```erb/, button)
    assert_match(/^TypeScript:\n\n```tsx/, button)

    events = DocsMarkdown.files.fetch("guides/events.md")
    assert_match(/^Rails:\n\n\| Event \| Kind \| Turbo event/, events)
    assert_match(/^TypeScript:\n\n\| Event \| Kind \| htmx event/, events)
  end

  test "the Turbo guide's JavaScript table lists the modules the contract publishes" do
    assert_equal Lostcoords::Ui::Contract.to_h[:javascript].keys.sort, DocsTurbo::JAVASCRIPT.keys.sort
    Lostcoords::Ui::Contract.to_h[:javascript].each do |name, exports|
      exports.each { assert_includes DocsTurbo::JAVASCRIPT.fetch(name), it, "#{name} names #{it}" }
    end
  end
end
