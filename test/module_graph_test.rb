require "test_helper"

module Lostcoords::Ui
  class ModuleGraphTest < ActiveSupport::TestCase
    test "a module imports what its import and export statements name, over several lines too" do
      imports = ModuleGraph.imports(<<~JS)
        import { Controller } from "@hotwired/stimulus"
        import Default, {
          first,
          second as renamed,
        } from "helpers/many_lines"
        import * as everything from "helpers/namespace"
        import "helpers/side_effect"
        export { thing } from "helpers/re_export"
        export * from "helpers/re_export_all"
        export * as named from "helpers/re_export_named"
        import{minified}from"helpers/minified";import"helpers/minified_side_effect"
      JS

      assert_equal %w[@hotwired/stimulus helpers/many_lines helpers/namespace helpers/side_effect helpers/re_export helpers/re_export_all helpers/re_export_named helpers/minified helpers/minified_side_effect], imports.static
      assert_empty imports.dynamic
    end

    test "import() with a string is a dynamic import, and import.meta and a property named import are none" do
      imports = ModuleGraph.imports(<<~JS)
        const load = () => import("maplibre-gl")
        const chart = await import( "helpers/chart", { with: { type: "javascript" } } )
        promise ||= import("cytoscape").then((module) => module.default)
        const named = import(`controllers/${name}_controller`)
        const prefixed = import("helpers/" + name)
        const here = import.meta.url
        exporter.import("not/a/module")
        const options = { import: "not/a/module" }
      JS

      assert_empty imports.static
      assert_equal %w[maplibre-gl helpers/chart cytoscape], imports.dynamic
    end

    test "the word import in a comment, a string, a template or a regular expression imports nothing" do
      imports = ModuleGraph.imports(<<~'JS')
        // import "commented/line"
        /*
        import "commented/block"
        */
        const text = "import 'in/a/string' from"
        const template = `
        import "in/a/template"
        ${await import("inside/template/code")}
        `
        const pattern = /import "in\/a\/regex"/
        const ratio = width / 2 / height // import "after/division"
        export { local }
        export default function from() { return "not/a/module" }
        import "real/one"
      JS

      assert_equal %w[real/one], imports.static
      assert_equal %w[inside/template/code], imports.dynamic
    end

    test "a module without import or export imports nothing" do
      assert_equal ModuleGraph::Imports.none, ModuleGraph.imports("window.importer = 1")
    end

    test "the graph follows imports by importmap name, however deep, each module once" do
      sources = {
        "/assets/application-1.js" => %(import "@hotwired/turbo-rails"\nimport "controllers"\nimport "lostcoords/ui"),
        "/assets/controllers/index-1.js" => %(import { application } from "controllers/application"),
        "/assets/controllers/application-1.js" => %(import { Application } from "@hotwired/stimulus"),
        "/assets/lostcoords/ui/index-1.js" => %(import "lostcoords/ui/helpers/tooltip"\nimport "@hotwired/turbo-rails"),
        "/assets/lostcoords/ui/helpers/tooltip-1.js" => %(import "lostcoords/ui/helpers/place"\nconst lazy = () => import("lostcoords/ui/helpers/lazy")),
        "/assets/lostcoords/ui/helpers/place-1.js" => %(import "lostcoords/ui/helpers/tooltip"),
        "/assets/lostcoords/ui/helpers/lazy-1.js" => ""
      }
      urls = sources.keys.to_h { |url| [ url.delete_prefix("/assets/").sub(/-1\.js\z/, "").delete_suffix("/index"), url ] }
        .merge("@hotwired/turbo-rails" => "/assets/turbo.min-1.js", "@hotwired/stimulus" => "https://cdn.example.com/stimulus.js")
      graph = ModuleGraph.new(urls) { |url| ModuleGraph.imports(sources[url]) if sources.key?(url) }

      assert_equal %w[/assets/application-1.js /assets/turbo.min-1.js /assets/controllers/index-1.js /assets/lostcoords/ui/index-1.js
        /assets/controllers/application-1.js /assets/lostcoords/ui/helpers/tooltip-1.js https://cdn.example.com/stimulus.js /assets/lostcoords/ui/helpers/place-1.js], graph.walk(%w[application])
      assert_includes graph.walk(%w[lostcoords/ui], dynamic: true), "/assets/lostcoords/ui/helpers/lazy-1.js"
      assert_equal [], graph.walk(%w[not/pinned])
    end

    test "a relative or absolute specifier resolves against the URL of the module that names it, as the browser resolves it" do
      sources = {
        "https://assets.example.com/assets/vendor/chart-1.js" => %(import "./chunk-abc1234.digested.js"\nimport "../shared-def5678.digested.js"\nimport "/assets/root-1.js"),
        "https://assets.example.com/assets/vendor/chunk-abc1234.digested.js" => %(import "https://cdn.example.com/elsewhere.js"\nimport "./missing-name"),
        "/assets/application-1.js" => %(import "./sibling-1.js")
      }
      graph = ModuleGraph.new("chart" => sources.keys.first, "application" => "/assets/application-1.js") { |url| ModuleGraph.imports(sources[url]) if sources.key?(url) }

      assert_equal %w[https://assets.example.com/assets/vendor/chart-1.js https://assets.example.com/assets/vendor/chunk-abc1234.digested.js https://assets.example.com/assets/shared-def5678.digested.js
        https://assets.example.com/assets/root-1.js https://cdn.example.com/elsewhere.js https://assets.example.com/assets/vendor/missing-name], graph.walk(%w[chart])
      assert_equal %w[/assets/application-1.js /assets/sibling-1.js], graph.walk(%w[application])
    end
  end
end
