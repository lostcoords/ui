require "test_helper"
require "open3"
require "rubygems/package"
require "tmpdir"
load File.expand_path("../bin/build", __dir__)

# The gem's JavaScript has no comments (bin/build gem); each module must still be the program its
# source is.
class BuildGemTest < ActiveSupport::TestCase
  Strip = BuildGem::JavaScriptComments
  ROOT = Pathname(BuildGem::ROOT)
  # Parses each pair of files with acorn (prettier's copy, a dev dependency) and prints the pairs
  # whose syntax trees differ once positions are set aside, and the files that still hold a comment.
  COMPARE = <<~JS
    import { readFileSync } from "node:fs"
    import { parsers } from "prettier/plugins/acorn"
    const POSITIONS = new Set(["start", "end", "range", "loc", "comments"])
    const tree = (node) => JSON.stringify(node, (key, value) => (POSITIONS.has(key) ? undefined : value))
    const problems = []
    for (const [source, stripped] of JSON.parse(process.argv[1])) {
      const before = await parsers.acorn.parse(readFileSync(source, "utf8"), {})
      const after = await parsers.acorn.parse(readFileSync(stripped, "utf8"), {})
      if (tree(before) !== tree(after)) problems.push(`${source}: another program once stripped`)
      if (after.comments.length) problems.push(`${source}: ${after.comments.length} comments left`)
    }
    console.log(problems.join("\\n"))
  JS

  test "a comment leaves with its line, or its spaces, and a // in a string, template or regexp stays" do
    source = <<~JS
      // A module comment
      /**
       * Docs
       */
      const url = "https://example.com" // the host
      const pattern = /\\/\\/[^/]*/g
      const half = total / 2 /* rounded */ / 1
      const label = `a // b ${ "/* c */" + `${ 1 /* d */ }` } e`
      if (a) return /* why */ b
      return/*
      */value
    JS
    stripped = <<~JS
      const url = "https://example.com"
      const pattern = /\\/\\/[^/]*/g
      const half = total / 2 / 1
      const label = `a // b ${ "/* c */" + `${ 1 }` } e`
      if (a) return b
      return
      value
    JS

    assert_equal stripped, Strip.strip(source)
  end

  test "every kit module stripped is the same program, with no comment left" do
    sources = Dir[ROOT.join("packages/ui/js/**/*.js")].sort
    assert_operator sources.size, :>, 50

    Dir.mktmpdir do |directory|
      pairs = sources.each_with_index.map do |source, index|
        stripped = File.join(directory, "#{index}.js")
        File.write(stripped, Strip.strip(File.read(source)))
        [ source, stripped ]
      end
      output, error, status = Open3.capture3("node", "--input-type=module", "-e", COMPARE, pairs.to_json, chdir: ROOT.to_s)

      assert status.success?, error
      assert_empty output.strip
    end
  end

  test "the stripped feature list is the one the server reads" do
    source = File.read(Lostcoords::Ui::Features::SOURCE)

    assert_equal Lostcoords::Ui::Features.parse(source), Lostcoords::Ui::Features.parse(Strip.strip(source))
    assert_operator Strip.strip(source).bytesize, :<, source.bytesize * 0.8
  end

  test "the gem holds the gemspec's files, its JavaScript stripped" do
    Dir.mktmpdir do |directory|
      gem = Gem::DefaultUserInteraction.use_ui(Gem::SilentUI.new) { BuildGem.run([ "--output", File.join(directory, "kit.gem") ]) }
      package = Gem::Package.new(gem)
      spec = Gem::Specification.load(ROOT.join("lostcoords-ui.gemspec").to_s)
      files = {}
      package.extract_files(directory)

      assert_equal spec.files.sort, package.spec.files.sort
      assert_includes package.spec.files, "CHANGELOG.md"
      assert_includes package.spec.files, "UPGRADING.md"
      Dir.chdir(directory) { Dir["packages/ui/js/**/*.js"] }.each do |file|
        files[file] = File.read(File.join(directory, file)) == Strip.strip(ROOT.join(file).read)
      end
      assert_operator files.size, :>, 50
      assert files.values.all?, "not stripped: #{files.reject { |_, same| same }.keys.join(', ')}"
      assert_equal ROOT.join("config/importmap.rb").read, File.read(File.join(directory, "config/importmap.rb"))
    end
  end

  # An app boots the gem as RubyGems installs it, away from this repository: a file the runtime reads
  # but the gemspec leaves out (0.26.0 read spec/cases/normalize.yml at load) stops every app.
  BOOT = <<~'RUBY'
    # Load Ruby’s YAML before Rails activates dependencies in the unbundled process.
    require "yaml"
    require "rails"
    require "action_controller/railtie"
    require "action_view/railtie"
    gem "lostcoords-ui"
    require "lostcoords/ui"
    loaded = $LOADED_FEATURES.grep(%r{/lostcoords/ui\.rb\z})
    abort "lostcoords/ui came from #{loaded.inspect}" if loaded.empty? || !loaded.all? { it.start_with?(File.realpath(ENV.fetch("KIT_GEMS"))) }
    class Boot < Rails::Application
      config.root = __dir__
      config.eager_load = true
      config.secret_key_base = "boot"
      config.logger = Logger.new(nil)
    end
    Boot.initialize!
    puts ActionController::Base.render(inline: %(<%= lc_button "Save", variant: :primary %>))
    puts ActionController::Base.render(inline: %(<%= lc_badge "Codex", inline: true, icon: "brand-codex" %>))
    require "generators/lostcoords_ui/agents/agents_generator"
    LostcoordsUi::Generators::AgentsGenerator.start([], destination_root: __dir__)
    require "generators/lostcoords_ui/gallery/gallery_generator"
    Dir.mkdir("config") unless Dir.exist?("config")
    File.write("config/routes.rb", "Rails.application.routes.draw do\nend\n")
    LostcoordsUi::Generators::GalleryGenerator.start([], destination_root: __dir__)
    puts ActionController::Base.render(inline: File.read("app/views/ui_gallery/show.html.erb"))
    require "lostcoords/ui/view_check"
    abort "ViewCheck rules missing" unless Lostcoords::Ui::ViewCheck::RULES.key?(:img_size)
  RUBY

  test "the installed gem boots, renders, generates AGENTS.md and loads ViewCheck" do
    Dir.mktmpdir do |directory|
      gem = Gem::DefaultUserInteraction.use_ui(Gem::SilentUI.new) { BuildGem.run([ "--output", File.join(directory, "kit.gem") ]) }
      gems = File.join(directory, "gems")
      _, error, status = Open3.capture3("gem", "install", "--local", "--ignore-dependencies", "--no-document", "--install-dir", gems, gem)
      assert status.success?, error
      File.write(File.join(directory, "boot.rb"), BOOT)

      output, error, status = Bundler.with_unbundled_env do
        env = { "KIT_GEMS" => gems, "GEM_PATH" => [ gems, *Gem.path ].join(File::PATH_SEPARATOR), "RUBYOPT" => nil, "RUBYLIB" => nil }
        Open3.capture3(env, "ruby", "boot.rb", chdir: directory)
      end

      assert status.success?, error
      assert_includes output, %(<button class="lc-button lc-button--primary lc-button--md")
      assert_includes output, "lc-badge--inline"
      assert_includes output, "lc-page"
      guidance = File.read(File.join(directory, "AGENTS.md"))
      assert_includes guidance, "## lostcoords-ui #{Lostcoords::Ui::VERSION}"
      assert_includes guidance, "/doc/guides/interface-design.md"
      assert_includes guidance, "Review the whole screen."
      assert_includes guidance, "assert_lc_shared_layout"
      assert_includes guidance, "Layout helpers are optional."
      assert_includes guidance, "Style the documented root"
      assert_includes guidance, "Compare before and after on desktop and phones, including 320 CSS px"
      installed_guide = Dir[File.join(gems, "gems", "lostcoords-ui-*", "doc/guides/interface-design.md")].sole
      assert_includes File.read(installed_guide), "write a short brief"
    end
  end
end
