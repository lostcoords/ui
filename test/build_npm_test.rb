require "test_helper"
require "json"
require "open3"
require "tailwindcss/ruby"
require "tmpdir"
load File.expand_path("../bin/build", __dir__)

# @lostcoords/ui is built from the gem's sources (bin/build npm). What it publishes must work in an
# app with no importmap: each import resolves, and what package.json exports exists.
class BuildNpmTest < ActiveSupport::TestCase
  ROOT = Pathname(BuildNpm::ROOT)

  DIST = Pathname(Dir.mktmpdir("build-npm")).tap { |dir| BuildNpm.run([ "--output", dir.to_s ]) }
  Minitest.after_run { FileUtils.rm_rf(DIST) }

  def dist = DIST

  # The module specifiers a file imports: static imports and re-exports start a line (or a `} from`
  # line), dynamic ones are `import("...")`. Comment lines are left out.
  def specifiers(path)
    File.readlines(path).reject { it.lstrip.start_with?("//", "*", "/*") }.join.scan(
      /^(?:import|export)\b[^"';]*?\bfrom\s*["']([^"']+)["']|^import\s*["']([^"']+)["']|^\s*\}\s*from\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']/m
    ).flatten.compact
  end

  test "a gem's prerelease is semver for npm, in one place" do
    {
      "0.26.0.rc1" => "0.26.0-rc.1", "0.26.0.rc.2" => "0.26.0-rc.2", "0.27.0.beta10" => "0.27.0-beta.10",
      "0.26.0.alpha" => "0.26.0-alpha", "0.26.0" => "0.26.0", "1.0.0" => "1.0.0"
    }.each { |gem_version, npm| assert_equal npm, BuildNpm.npm_version(gem_version) }
    assert_raises(ArgumentError) { BuildNpm.npm_version("1.0") }
    assert_match(/\A\d+\.\d+\.\d+(-[\w.]+)?\z/, JSON.parse((dist / "package.json").read).fetch("version"))
    assert_equal BuildNpm.npm_version(Lostcoords::Ui::VERSION), JSON.parse((dist / "package.json").read).fetch("version")
  end

  test "the built package is public and carries no private flag" do
    package = JSON.parse((dist / "package.json").read)
    assert_equal "@lostcoords/ui", package["name"]
    refute package.key?("private")
    assert_equal "^3.2.2", package.dig("peerDependencies", "@hotwired/stimulus")
    refute package.dig("dependencies", "@hotwired/stimulus")
    assert package.dig("peerDependenciesMeta", "@hotwired/turbo-rails", "optional")
  end

  test "specifiers become relative paths" do
    assert_equal 'import { x } from "./y.js"', BuildNpm.relative_specifiers('import { x } from "lostcoords/ui/helpers/y"', from: "helpers/z.js")
    assert_equal 'import("../helpers/y.js")', BuildNpm.relative_specifiers('import("lostcoords/ui/helpers/y")', from: "controllers/c.js")
    assert_equal 'import "../index.js"', BuildNpm.relative_specifiers('import "lostcoords/ui"', from: "helpers/z.js")
    assert_equal 'import "./helpers/y.js"', BuildNpm.relative_specifiers("import 'lostcoords/ui/helpers/y'".tr("'", '"'), from: "index.js")
  end

  test "every import in the build resolves, and no bare lostcoords/ui specifier is left" do
    bare = []
    missing = []
    Dir[dist / "{js,check}/**/*.{js,mjs}"].each do |path|
      specifiers(path).each do |specifier|
        # check/ imports "lostcoords/ui" inside the page under test, where an importmap names it.
        next if specifier == "lostcoords/ui" && path.include?("/check/")
        bare << "#{path}: #{specifier}" if specifier.match?(%r{\Alostcoords/ui(/|\z)})
        missing << "#{path}: #{specifier}" if specifier.start_with?(".") && !File.file?(File.expand_path(specifier, File.dirname(path)))
      end
    end
    assert_empty bare
    assert_empty missing
    assert_operator Dir[dist / "js/**/*.js"].sum { specifiers(it).size }, :>, 100
  end

  test "the other imports are Stimulus, Turbo, Node or the package's own" do
    allowed = %r{\A(@hotwired/(stimulus|turbo-rails)|node:.+|\.{1,2}/.+)\z}
    others = Dir[dist / "{js,check}/**/*.{js,mjs}"].flat_map { specifiers(it) }.reject { it.match?(allowed) || it == "lostcoords/ui" }
    assert_empty others.uniq
  end

  test "every CSS import resolves" do
    css = Dir[dist / "css/**/*.css"]
    assert_operator css.size, :>, 50
    css.each do |path|
      File.read(path).scan(/@import\s+["']([^"']+)["']/) do |(file)|
        assert File.file?(File.expand_path(file, File.dirname(path))), "#{path} imports #{file}"
      end
    end
    assert_includes (dist / "css/index.css").read, '@import "./theme.css"'
  end

  test "an installed app can import controls and add document styles by package name" do
    Dir.mktmpdir do |root|
      scope = Pathname(root).join("node_modules/@lostcoords")
      scope.mkpath
      File.symlink(dist, scope.join("ui"))
      File.write("#{root}/app.css", <<~CSS)
        @import "tailwindcss" source(none);
        @import "@lostcoords/ui/css/controls.css";
        @import "@lostcoords/ui/css/document.css";
      CSS
      _, error, status = Open3.capture3(Tailwindcss::Ruby.executable, "-i", "app.css", "-o", "out.css", chdir: root)
      assert status.success?, error
      css = File.read("#{root}/out.css")
      assert_includes css, ".lc-button--secondary"
      assert_match(/\.lc-button-row\s*\{[^}]*translate:\s*none/, css)
      assert_includes css, "code:not(:where(pre code))"
      assert_not_includes css, ".lc-carousel"
    end
  end

  test "each export names a file the build holds, and npm pack lists them" do
    package = JSON.parse((dist / "package.json").read)
    targets = package.fetch("exports").flat_map do |name, target|
      target = target.values_at("types", "default").join("\n") if target.is_a?(Hash)
      pattern = target.split("\n").first.sub("*", "**")
      files = Dir[dist / pattern].select { File.file?(it) }.map { Pathname(it).relative_path_from(dist).to_s }
      assert_not_empty files, "#{name} => #{target} matches nothing"
      files
    end
    out, error, status = Open3.capture3("npm", "pack", "--dry-run", "--json", chdir: dist.to_s)
    assert status.success?, error
    packed = JSON.parse(out).first.fetch("files").map { it.fetch("path") }
    assert_empty targets - packed
    assert_includes packed, "README.md"
    assert_includes packed, "CHANGELOG.md"
    assert_includes packed, "UPGRADING.md"
    assert_includes packed, "LICENSE"
  end

  test "the budgets in check/ find the package's own modules" do
    assert_empty Dir[dist / "check/*.mjs"].select { File.read(it).include?("../packages/") }
    assert_includes (dist / "check/work_budget.mjs").read, '"../js/"'
  end

  test "@lostcoords/ui/testing exports the budgets, layout check and waits, with types" do
    package = JSON.parse((dist / "package.json").read)
    assert_equal({ "types" => "./check/testing.d.mts", "default" => "./check/testing.mjs" }, package.dig("exports", "./testing"))
    assert (dist / "check/testing.mjs").file?
    assert (dist / "check/interaction_layout.mjs").file?
    types = (dist / "check/testing.d.mts").read
    %w[assertScreenLayout assertTabWalk assertFocusRing assertPage assertPageWork assertWork assertStableLayout assertSharedLayout traceWork waitForFrames started settled].each do |name|
      assert_includes (dist / "check/testing.mjs").read, name
      assert_includes types, "function #{name}("
    end
  end

  test "the TypeScript core ships compiled, with each import resolving and no test" do
    package = JSON.parse((dist / "package.json").read)
    # Node cannot strip types inside node_modules: the entries are compiled, with declarations, and the sources stay for Bun.
    assert_equal({ "types" => "./jsx/index.d.ts", "default" => "./jsx/index.js" }, package.dig("exports", "./jsx"))
    assert_equal "./jsx/jsx-runtime.js", package.dig("exports", "./jsx-runtime", "default")
    assert_equal "./jsx/*", package.dig("exports", "./jsx/*")
    assert_includes package.fetch("files"), "jsx"
    assert_empty Dir[dist / "jsx/**/*.test.ts*"] + Dir[dist / "jsx/**/*.fixture.tsx"]
    assert_equal "./locales/index.js", package.dig("exports", "./locales", "default")
    assert (dist / "jsx/index.d.ts").file? && (dist / "jsx/index.js.map").file?
    assert_includes package.fetch("files"), "locales"
    assert (dist / "locales/index.js").file?
    %w[index.js jsx.js spec.js generated/specs.js components/button.js].each { assert (dist / "jsx" / it).file?, it }
    assert_empty Dir[dist / "jsx/**/*.{ts,tsx}"].reject { it.end_with?(".d.ts") }, "sources beside declarations would be read in their place"

    missing = Dir[dist / "jsx/**/*.{js,d.ts}"].flat_map do |path|
      specifiers(path).filter_map do |specifier|
        target = File.expand_path(specifier, File.dirname(path))
        "#{path}: #{specifier}" if specifier.start_with?(".") && !File.file?(target)
      end
    end
    assert_empty missing
  end

  test "source maps point into the tagged package's sources" do
    root = "https://raw.githubusercontent.com/lostcoords/ui/v#{Lostcoords::Ui::VERSION}/packages/ui/"
    invalid = Dir[dist / "{jsx,locales}/**/*.map"].reject do |path|
      map = JSON.parse(File.read(path))
      map["sourceRoot"] == root && map.fetch("sources").all? do |source|
        source.start_with?("jsx/", "locales/") && (ROOT / "packages/ui" / source).file?
      end
    end
    assert_empty invalid
  end

  test "the TSX ViewCheck ships its sources and the lc-check bin, each import resolving, with oxc-parser a dependency" do
    package = JSON.parse((dist / "package.json").read)
    assert_equal "check/lc-check.ts", package.dig("bin", "lc-check")
    assert_equal "./check/view_check.ts", package.dig("exports", "./check")
    assert package.dig("dependencies", "oxc-parser")
    assert_nil package.dig("peerDependencies", "oxc-parser")
    %w[view_check.ts lc-check.ts jsx.ts kit.ts generated/kit.ts].each { assert (dist / "check" / it).file?, it }
    assert_empty Dir[dist / "check/**/*.test.ts"]
    assert (dist / "check/lc-check.ts").executable?
    assert_equal "#!/usr/bin/env bun", (dist / "check/lc-check.ts").readlines.first.chomp

    sources = Dir[dist / "check/**/*.ts"]
    others = sources.flat_map do |path|
      specifiers(path).filter_map do |specifier|
        next specifier unless specifier.start_with?(".")
        "#{path}: #{specifier}" unless File.file?(File.expand_path(specifier, File.dirname(path)))
      end
    end
    assert_equal %w[node:fs node:path node:path/posix oxc-parser], others.uniq.sort
  end

  test "the installed lc-check refreshes app guidance and checks it without writing" do
    Dir.mktmpdir("agents-consumer") do |app|
      modules = Pathname(app) / "node_modules"
      package = modules / "@lostcoords/ui"
      FileUtils.mkdir_p([ package.dirname, modules / ".bin" ])
      FileUtils.cp_r(dist, package)
      File.symlink(ROOT / "node_modules/oxc-parser", modules / "oxc-parser")
      File.symlink(package / "check/lc-check.ts", modules / ".bin/lc-check")

      message, status = Open3.capture2e("bunx", "--no-install", "lc-check", "--gallery", chdir: app)
      assert status.success?, message
      assert_includes (Pathname(app) / "ui_gallery.tsx").read, "<LcPage"

      run = ->(*args) { Open3.capture2e("bunx", "--no-install", "lc-check", "--agents", *args, chdir: app) }
      path = Pathname(app) / "AGENTS.md"
      app_rules = "# App\n\nUse our project vocabulary.\n"
      path.write(app_rules)
      message, status = run.call("--check")
      refute status.success?, message
      assert_includes message, "run bunx lc-check --agents"
      assert_equal app_rules, path.read

      message, status = run.call
      assert status.success?, message
      current = path.read
      assert_includes current, "@lostcoords/ui/doc/guides/interface-design.md"
      assert_includes current, "Review the whole screen."
      assert_includes current, "assertSharedLayout"
      assert_includes current, "Layout helpers are optional."
      assert_includes current, "Style the documented root"
      assert_includes current, "Compare before and after on desktop and phones, including 320 CSS px"
      assert_includes (package / "doc/guides/interface-design.md").read, "write a short brief"

      old = current.sub(/<!-- lostcoords-ui \S+:/, "<!-- lostcoords-ui 0.0.1:") + "\n## Deployment\n"
      path.write(old)
      message, status = run.call("--check")
      refute status.success?, message
      assert_equal old, path.read
      message, status = run.call
      assert status.success?, message
      expected = current + "\n## Deployment\n"
      assert_equal expected, path.read
      message, status = run.call
      assert status.success?, message
      assert_equal expected, path.read
      message, status = run.call("--check")
      assert status.success?, message
    end
  end

  test "the hosts are exports, and the htmx host's loaders name chunks the package holds" do
    exports = JSON.parse((dist / "package.json").read).fetch("exports")
    assert_equal "./js/index.js", exports.fetch("./hosts/turbo")
    assert_equal "./js/htmx.js", exports.fetch("./hosts/htmx")

    loaders = (dist / "js/helpers/hosts/controllers.js").read
    specifiers = loaders.scan(/import\("([^"]+)"\)/).flatten
    assert_not_empty specifiers
    specifiers.each { assert (dist / "js/helpers/hosts" / it).exist?, "#{it} is not in the package" }
    refute_includes loaders, "lostcoords/ui"
  end

  test "neither host needs the other's library" do
    htmx = %w[js/htmx.js js/helpers/hosts/htmx.js js/helpers/hosts/loaders.js js/helpers/core.js].flat_map { specifiers(dist / it) }
    assert_empty htmx.grep(/turbo/)
    assert_empty specifiers(dist / "js/index.js").grep(/htmx/)
  end

  test "Astro registers the packaged JSX renderer and passes rendered slots to kit components" do
    package = JSON.parse((dist / "package.json").read)
    assert (dist / package.dig("exports", "./astro", "types")).file?
    assert package.dig("peerDependenciesMeta", "astro", "optional")

    out, error, status = Open3.capture3("node", "--input-type=module", stdin_data: <<~'JS', chdir: dist.to_s)
      import assert from "node:assert/strict"
      import integration from "@lostcoords/ui/astro"
      import { LcButton, LcDialog, raw } from "@lostcoords/ui/jsx"

      let entry
      integration().hooks["astro:config:setup"]({ addRenderer: renderer => { entry = renderer } })
      const { default: renderer } = await import(entry.serverEntrypoint)
      assert.equal(renderer.name, entry.name)
      assert.equal(await renderer.check(() => { throw Error("unrelated component") }), false)
      assert.equal(await renderer.check(LcButton), true)
      const slot = "<strong>&lt;Open&gt;</strong>"
      const result = await renderer.renderToStaticMarkup(LcButton, { variant: "secondary" }, { default: slot })
      assert.equal(result.html, LcButton({ variant: "secondary", children: raw(slot) }).toString())

      const footer = LcDialog.Footer({ children: LcDialog.Close({ label: "Close it" }) })
      const dialog = await renderer.renderToStaticMarkup(LcDialog, {
        id: "astro-dialog", title: "Details", label: "Open details", children: [footer],
      }, {})
      assert.match(dialog.html, /data-slot="dialog-footer".*Close it/)
      assert.equal(await renderer.check(LcDialog.Footer), true)
      await assert.rejects(renderer.renderToStaticMarkup(LcDialog.Footer, {}, {}), /Call LcDialog\.Footer/)
    JS
    assert status.success?, out + error
  end

  test "the tsf plugin is built, needs no tsf, and connects the request's page to a render" do
    package = JSON.parse((dist / "package.json").read)
    assert (dist / package.dig("exports", "./tsf", "types")).file?
    dependencies = %w[dependencies peerDependencies optionalDependencies devDependencies].flat_map { package.fetch(it, {}).keys }
    refute_includes dependencies, "tsf"
    assert_equal %w[../jsx/host.js ../jsx/translate.js], specifiers(dist / "tsf/index.js").sort

    out, error, status = Open3.capture3("node", "--input-type=module", stdin_data: <<~'JS', chdir: dist.to_s)
      import assert from "node:assert/strict"
      import { lostcoordsUi } from "@lostcoords/ui/tsf"
      import { hostOf, LcBadge } from "@lostcoords/ui/jsx"

      const registered = {}
      lostcoordsUi().setup({
        request: () => new Request("https://example.test/projects?sort=name&page=2"),
        locale: () => undefined,
        validation: (reader) => { registered.reader = reader },
        stimulusControllers: (options) => { registered.prefix = options.prefix },
      })
      assert.equal(registered.prefix, "lc-")
      const request = new Request("https://example.test/", { headers: { "X-Lc-Validate": "post%5Btitle%5D" } })
      assert.deepEqual(registered.reader(request), ["post[title]"])
      assert.deepEqual(hostOf(), { path: "/projects", query: { sort: "name", page: "2" } })
      assert.match(LcBadge({ children: "New" }).toString(), /New/)
    JS
    assert status.success?, out + error
  end

  # Node refuses to strip types inside node_modules, so the package ships compiled ESM: no loader, no Bun.
  test "the built @lostcoords/ui/jsx imports and renders under plain node, and tsc reads its declarations" do
    Dir.mktmpdir("jsx-consumer") do |app|
      scope = Pathname(app) / "node_modules/@lostcoords"
      FileUtils.mkdir_p(scope)
      File.symlink(dist.to_s, (scope / "ui").to_s)

      File.write("#{app}/render.mjs", <<~JS)
        import { LcButton, LcAlert, SAFE } from "@lostcoords/ui/jsx"
        import { ja } from "@lostcoords/ui/locales"
        console.log(JSON.stringify([LcButton({ children: "Go" }).toString(), LcAlert({ children: "Hi" }).toString().includes("Hi"), typeof SAFE, typeof ja]))
      JS
      out, error, status = Open3.capture3("node", "render.mjs", chdir: app)
      assert status.success?, error
      html, alert, marker, pack = JSON.parse(out)
      assert_includes html, ">Go</button>"
      assert alert
      assert_equal "symbol", marker
      assert_equal "object", pack

      File.write("#{app}/use.ts", <<~TS)
        import { LcButton } from "@lostcoords/ui/jsx"
        export const html: string = LcButton({ children: "x" }).toString()
        // @ts-expect-error the declarations know variant is not "huge"
        export const bad = LcButton({ variant: "huge" })
      TS
      File.write("#{app}/tsconfig.json", JSON.generate(compilerOptions: { module: "ESNext", moduleResolution: "bundler", strict: true, noEmit: true, skipLibCheck: false, types: [], lib: [ "ESNext", "DOM" ] }, include: [ "use.ts" ]))
      out, status = Open3.capture2e(ROOT.join("node_modules/.bin/tsc").to_s, "-p", app)
      assert status.success?, out
    end
  end

  test "every module under js/ ships its declaration, and an app's tsc imports the helpers typed" do
    missing = Dir[dist / "js/**/*.js"].reject { File.file?(it.sub(/\.js\z/, ".d.ts")) }
    assert_empty missing
    refute_empty Dir[dist / "js/helpers/*.d.ts"]
    bare = Dir[dist / "js/**/*.d.ts"].select { File.read(it).match?(%r{["']lostcoords/ui}) }
    assert_empty bare

    Dir.mktmpdir do |app|
      FileUtils.mkdir_p("#{app}/node_modules/@lostcoords")
      FileUtils.ln_s(dist.to_s, "#{app}/node_modules/@lostcoords/ui")
      File.write("#{app}/use.ts", <<~TS)
        import { openDialog, closeDialog } from "@lostcoords/ui/helpers/dialog"
        import { prefersReducedMotion } from "@lostcoords/ui/helpers/viewport"
        export const close: Promise<void> = closeDialog(document.querySelector("dialog")!)
        export const open: () => void = openDialog(document.querySelector("dialog")!, { anchor: null })
        export const reduced: boolean = prefersReducedMotion()
      TS
      File.write("#{app}/tsconfig.json", JSON.generate(compilerOptions: { module: "ESNext", moduleResolution: "bundler", strict: true, noEmit: true, skipLibCheck: false, types: [], lib: [ "ESNext", "DOM" ] }, include: [ "use.ts" ]))
      out, status = Open3.capture2e(ROOT.join("node_modules/.bin/tsc").to_s, "-p", app)
      assert status.success?, out
    end
  end

  test "the gem ships neither the built package nor its package.json" do
    spec = Gem::Specification.load(ROOT.join("lostcoords-ui.gemspec").to_s)
    shipped = spec.files
    assert_empty shipped.grep(%r{\Apackages/ui/(dist|package\.json|README)})
    refute_empty shipped.grep(%r{\Apackages/ui/js/})
  end
end
