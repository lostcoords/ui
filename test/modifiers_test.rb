require "test_helper"

module Lostcoords::Ui
  # The root: and modifiers: rows of spec/components, which both renderers read (lc_root, rootAttrs),
  # hold together: each row names an option of its component, its omit: and when: are values the
  # option takes, and the class it can add is one the component's stylesheet declares (or a state
  # the stylesheet leaves unstyled, such as a default tone).
  class ModifiersTest < ActiveSupport::TestCase
    def tabled = Component.all.select(&:root)

    test "a component's root class is declared, and each row names an option and values it takes" do
      assert_operator tabled.size, :>=, 25
      tabled.each do |component|
        name = component.name.demodulize

        assert_includes component.surface[:classes], component.root.fetch("class"), "#{name}: the root class is in classes:"
        component.modifiers.each do |row|
          option = component.options.find { it.name.to_s == row.fetch("option") }

          assert option, "#{name}: modifiers: names #{row['option']}, which is no option"
          assert_empty row.keys - %w[option omit when prefix name], "#{name}: #{row} has a key a row does not take"
          next if option.flag? || option.values.nil?

          taken = option.values.map(&:to_s)
          [ row["omit"], row["when"] ].compact.each { assert_includes taken, it.to_s, "#{name}: #{row} names a value #{option.name} does not take" }
        end
      end
    end

    test "the modifiers an option adds follow the rows" do
      assert_equal [ :primary, :round ], Badge.modifier_names({ tone: :primary, shape: :round })
      assert_equal [ :default ], Badge.modifier_names({ tone: :default, shape: :square })
      assert_equal [ "padding-sm", :primary ], Card.modifier_names({ padding: :sm, tone: :primary, variant: :default })
      assert_equal [ "link" ], ListItem.modifier_names({ link: "/x", tone: :default })
      assert_equal [ :vertical ], Separator.modifier_names({ orientation: :vertical, tone: :default })
      assert_empty Separator.modifier_names({ orientation: :horizontal, tone: :default })
    end
  end
end
