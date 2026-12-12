Kiln.configure do |config|
  config.output = Rails.root.join("../../docs")
  config.url = "https://ui.lostcoords.com"
  config.files = { "minisearch-license.txt" => "vendor/minisearch/LICENSE", "octicons-license.txt" => "vendor/octicons/LICENSE" }
  # Component demos link to placeholder anchors on purpose.
  config.verify_skip = [ "[data-example-preview]", "[data-stress-copy]" ]
end

Kiln.pages do
  params :component, -> { Showcase.sections.map { { component: it.id } } }
  params :example_changelog, -> { DocsChangelog.pages.map { { page: it } } }
  params :markdown, -> { DocsMarkdown.paths.map { { kind: it.split("/").first, file: it.split("/").last } } }
  params :fixture, -> { FixturesController::PAGES.map { { page: it } } }
  params :stress, -> { DocsStress::UNITS.map { { unit: it.id } } }
  skip :lostcoords_ui_emoji_catalog, reason: "the docs export their own copy at /emoji-catalog.html"
end
