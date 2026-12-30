require "lostcoords/ui/stylesheets"

# Every file bin/spec writes, as { path => content }: the TypeScript core's modules,
# the host loaders, the controls stylesheet and the Markdown in doc/.
# test/generated_test.rb fails while any of them is out of date.
module Generated
  DOC = Rails.root.join("../../doc")

  def self.files
    docs = DocsMarkdown.files
    Lostcoords::Ui::Typescript.files.transform_keys { Pathname(it) }
      .merge(Lostcoords::Ui::HostLoaders::FILE => Lostcoords::Ui::HostLoaders.generate)
      .merge(Lostcoords::Ui::Stylesheets::ROOT.join("controls.css") => Lostcoords::Ui::Stylesheets.controls)
      .merge(docs.transform_keys { DOC.join(it) })
      .merge(agents_and_readme(docs))
  end

  # doc/agents/<host>.md and the README with its rules section: all from packages/ui/rules.json. The
  # Rails block's index reads the Markdown this run writes, not what was on disk.
  def self.agents_and_readme(docs)
    agents = Lostcoords::Ui::Agents
    readme = Lostcoords::Ui::Engine.root.join("README.md")
    text = readme.read.sub(agents::README_RULES) { agents.readme_rules }
    version = Lostcoords::Ui::VERSION
    unless Gem::Version.new(version).prerelease?
      text.sub!(/^gem "lostcoords-ui", "~> [\d.]+"$/) { %(gem "lostcoords-ui", "~> #{version}") }
    end
    {
      DOC.join("agents/rails.md") => agents.block(docs),
      DOC.join("agents/typescript.md") => agents.render("typescript", Lostcoords::Ui.npm_version),
      readme => text
    }
  end
  private_class_method :agents_and_readme

  # Rewrites what is stale and removes extra docs; returns the paths it changed.
  def self.write
    expected = files
    stale = stale_paths(expected)
    stale.each { |path| expected.key?(path) ? path.dirname.mkpath.then { path.write(expected[path]) } : path.delete }
    stale.map { relative(it) }
  end

  def self.stale = stale_paths(files).map { relative(it) }

  def self.stale_paths(expected)
    extra = Dir[DOC.join("{guides,components,agents}/*.md")].map { Pathname(it) } - expected.keys
    (expected.keys + extra).sort.reject { |path| expected.key?(path) && path.file? && path.read == expected[path] }
  end

  def self.relative(path) = path.relative_path_from(Lostcoords::Ui::Engine.root).to_s
  private_class_method :stale_paths, :relative
end
