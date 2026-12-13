require "test_helper"

module Lostcoords::Ui
  # packages/ui/jsx/generated is what bin/spec writes from spec/ and config/locales (test/generated_test.rb): the
  # TypeScript core validates with the data Component#parse does.
  class TypescriptTest < ActiveSupport::TestCase
    test "props are typed: the element's attributes, icons, times and required arguments" do
      types = File.read(File.join(Typescript::DIRECTORY, "types.ts"))
      button = types[/export type LcButtonProps = .*?\n}\n/m]

      assert_includes button, 'ElementAttributes<"button"> & {'
      assert_includes button, "icon?: IconName"
      assert_includes button, "availableAt?: Date"
      assert_includes types[/export type LcButtonLinkToProps = .*?\n}\n/m], "  url: string\n"
      assert_includes types[/export type LcIconButtonProps = .*?\n}\n/m], "  label: Child\n"
      assert_includes types[/export type LcButtonToProps = .*?\n}\n/m], 'ElementAttributes<"button", "button_to">'
      assert_includes types, 'import type { IconName } from "../components/icon.tsx"'
    end

    test "a component is listed for the TypeScript renderer once its module exists" do
      assert_equal %w[rails typescript], Typescript.renderers(:lc_button)
      assert_equal %w[rails typescript], Typescript.renderers(:lc_menu)
      assert_equal %w[rails], Typescript.renderers(:lc_tw)
    end
  end
end
