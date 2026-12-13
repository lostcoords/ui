require "test_helper"

module Lostcoords::Ui
  # packages/ui/html/generated is what bin/spec writes from spec/ and config/locales (test/generated_test.rb): the
  # TypeScript core validates with the data Component#parse does.
  class TypescriptTest < ActiveSupport::TestCase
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
  end
end
