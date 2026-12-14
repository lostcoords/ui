require "test_helper"

module Lostcoords::Ui
  class FeaturesTest < ActiveSupport::TestCase
    test "each feature names a kit module and, if it starts, a function that module exports" do
      assert_operator Features.all.size, :>=, 10
      Features.all.each do |feature|
        path = Engine.root.join("packages/ui/js/#{feature.module_name.delete_prefix("lostcoords/ui/")}.js")
        assert path.file?, "#{feature.module_name} is no kit module"
        next unless feature.start

        assert_match(/^export function #{feature.start}\(/, path.read, "#{feature.module_name} exports no #{feature.start}")
      end
    end

    test "each module the Turbo host splits has its half in helpers/hosts/turbo and a feature that loads it" do
      modules = Features.all.map(&:module_name)
      Features.halves.each do |name|
        assert Engine.root.join("packages/ui/js/helpers/hosts/turbo/#{name}.js").file?, "#{name} has no Turbo half"
        assert_includes modules, "lostcoords/ui/helpers/#{name}"
      end
    end

    test "a feature is found by its tag, not by its name in the page's text or in another attribute" do
      html = <<~HTML
        <pre>&lt;form data-lc-validate&gt; <code class="lc-tooltip">x</code></pre>
        <a href="#lc-hotkeys" data-turbo-confirm-tone="x">Keys</a>
        <div data-action="click->x#y" data-label="1 > 0" data-lc-autosubmit></div>
        <form data-label="1 > 0" data-lc-optimistic='{":scope > li": {"hidden": true}}'></form>
        <details open class="lc-collapsible-x"></details>
      HTML

      assert_equal %w[lostcoords/ui/helpers/tooltip lostcoords/ui/helpers/optimistic lostcoords/ui/helpers/hosts/turbo/optimistic], Features.modules(html)
    end

    test "preload scanning preserves multibyte attributes and skips unrelated slots" do
      html = '<p data-slot="avatar-image">写真</p>' * 100
      html << '<IMG alt="📷 新しい写真" data-slot="avatar-image"><form title="東京 > 京都" data-lc-validate>'
      original = html.dup.freeze

      assert_equal %w[lostcoords/ui/helpers/validate lostcoords/ui/helpers/avatar_photo], Features.modules(html.freeze)
      assert_equal original, html
    end

    test "a selector without a class, attribute or id is refused, as the server can't find its tag" do
      error = assert_raises(ArgumentError) { Features.parse(%(export const FEATURES = [\n  { "selector": "form", "module": "x" }\n]\n)) }
      assert_match "names no class, attribute or id", error.message
    end
  end
end
