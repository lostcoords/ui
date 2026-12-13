# Every file bin/spec writes from spec/, config/locales, the controllers and the docs' sources, as
# { path => content }: the TypeScript core's modules, the host loaders and the Markdown in doc/.
# test/generated_test.rb fails while any of them is out of date.
module Generated
  DOC = Rails.root.join("../../doc")
  TSF = Lostcoords::Ui::Engine.root.join("packages/ui-tsf")

  def self.files
    Lostcoords::Ui::Typescript.files.transform_keys { Pathname(it) }
      .merge(Lostcoords::Ui::HostLoaders::FILE => Lostcoords::Ui::HostLoaders.generate)
      .merge(DocsMarkdown.files.transform_keys { DOC.join(it) })
  end

  # Rewrites what is stale and removes extra docs; returns the paths it changed.
  def self.write
    expected = files
    stale = stale_paths(expected)
    stale.each { |path| expected.key?(path) ? path.dirname.mkpath.then { path.write(expected[path]) } : path.delete }
    stale.map { relative(it) }
  end

  def self.stale = stale_paths(files).map { relative(it) }

  def self.stale_paths(expected)
    extra = Dir[DOC.join("{guides,components}/*.md")].map { Pathname(it) } - expected.keys
    (expected.keys + extra).sort.reject { |path| expected.key?(path) && path.file? && path.read == expected[path] }
  end

  def self.relative(path) = path.relative_path_from(Lostcoords::Ui::Engine.root).to_s
  private_class_method :stale_paths, :relative
end
