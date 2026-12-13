require "test_helper"

module Lostcoords::Ui
  # packages/ui/html/generated is what bin/spec --generate writes from spec/ and config/locales: the
  # TypeScript core validates with the data Component#parse does.
  class TypescriptTest < ActiveSupport::TestCase
    test "the generated modules are current" do
      stale = Typescript.files.reject { |path, content| File.file?(path) && File.read(path) == content }.keys

      assert_empty stale.map { File.basename(it) }, "bin/spec --generate writes packages/ui/html/generated"
    end

    test "a type for each helper, and its options in the spec" do
      types = File.read(File.join(Typescript::DIRECTORY, "types.ts"))
      specs = File.read(File.join(Typescript::DIRECTORY, "specs.ts"))

      Spec.names.each do |name|
        data = Spec.read(name)
        Array(data["helpers"] || "lc_#{name}").each do |helper|
          assert_includes types, "export type #{helper.delete_prefix('lc_').split('_').map(&:capitalize).join}Props = "
          assert_includes specs, JSON.generate(helper)
        end
      end
    end

    test "props are typed: the element's attributes, icons, times and required arguments" do
      types = File.read(File.join(Typescript::DIRECTORY, "types.ts"))
      icons = File.read(File.join(Typescript::DIRECTORY, "icons.ts"))
      button = types[/export type ButtonProps = .*?\n}\n/m]

      assert_includes button, 'ElementAttributes<"button"> & {'
      assert_includes button, "icon?: IconName"
      assert_includes button, "available_at?: Date"
      assert_includes types[/export type ButtonLinkToProps = .*?\n}\n/m], "  url: string\n"
      assert_includes types[/export type IconButtonProps = .*?\n}\n/m], "  label: Child\n"
      assert_includes types[/export type ButtonToProps = .*?\n}\n/m], 'ElementAttributes<"button", "button_to">'
      Icons.catalog.values.flat_map(&:keys).uniq.each { assert_includes icons, JSON.generate(it) }
    end

    test "a component is listed for the TypeScript renderer once its module exists" do
      assert_equal %w[rails typescript], Typescript.renderers(:lc_button)
      assert_equal %w[rails typescript], Typescript.renderers(:lc_menu)
      assert_equal %w[rails], Typescript.renderers(:lc_tw)
    end

    test "every locale key of English is in the generated locales" do
      locales = File.read(File.join(Typescript::DIRECTORY, "locales.ts"))

      %w[skip_link spinner dialog].each { assert_includes locales, "\"#{it}\"" }
      assert_includes locales, "\"ja\""
    end
  end
end
