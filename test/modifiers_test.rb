require "test_helper"

module Lostcoords::Ui
  # The root: and modifiers: rows of spec/components, which both renderers read (lc_root, rootAttrs),
  # hold together: each row names an option of its component, its omit: and when: are values the
  # option takes, and the class it can add is one the component's stylesheet declares (or a state
  # the stylesheet leaves unstyled, such as a default tone).
  class ModifiersTest < ActiveSupport::TestCase
    def tabled = Component.all.select { it.marks.any? }

    test "a component's root and pieces are declared, and each row names an option and values it takes" do
      assert_operator tabled.size, :>=, 25
      tabled.each do |component|
        name = component.name.demodulize
        options = component.options.map { it.name.to_s }

        component.marks.each do |mark|
          assert_empty mark.keys - %w[class slot attributes attrs], "#{name}: #{mark} has a key a root or piece does not take"
          assert_includes component.surface[:classes], mark["class"], "#{name}: the class is in classes:" if mark["class"]
          assert_includes component.surface[:slots], mark["slot"], "#{name}: the slot is in slots:" if mark["slot"]
          assert_includes options, mark["attributes"], "#{name}: attributes: names #{mark['attributes']}, which is no option" if mark["attributes"]
        end
        component.modifiers.each do |row|
          option = component.options.find { it.name.to_s == row.fetch("option") }

          assert option || component.derived.include?(row["option"]), "#{name}: modifiers: names #{row['option']}, which is neither an option nor in derived:"
          assert_empty row.keys - %w[option omit when prefix name on same_as], "#{name}: #{row} has a key a row does not take"
          assert_includes component.pieces.keys.map(&:to_s), row["on"], "#{name}: #{row} is for a piece the table does not declare" if row["on"]
          next if option.nil? || option.flag? || option.values.nil?

          taken = option.values.map(&:to_s)
          [ row["omit"], row["when"] ].compact.each { assert_includes taken, it.to_s, "#{name}: #{row} names a value #{option.name} does not take" }
        end
        component.derived.each { assert_not_includes options, it, "#{name}: derived: #{it} is an option" }
      end
    end

    test "the modifiers an option adds follow the rows" do
      assert_equal [ :primary, :round ], Badge.modifier_names({ tone: :primary, shape: :round })
      assert_equal [ :default ], Badge.modifier_names({ tone: :default, shape: :square })
      assert_equal [ "padding-sm", :primary ], Card.modifier_names({ padding: :sm, tone: :primary, variant: :default })
      assert_equal [ "link" ], ListItem.modifier_names({ link: "/x", tone: :default })
      assert_equal [ :vertical ], Separator.modifier_names({ orientation: :vertical, tone: :default })
      assert_empty Separator.modifier_names({ orientation: :horizontal, tone: :default })
      assert_equal [ :sm, "icon-lg" ], IconButton.modifier_names({ size: :sm, icon_size: :lg })
      assert_equal [ :sm ], IconButton.modifier_names({ size: :sm, icon_size: :sm })
      assert_equal [ "padding-sm" ], Table.modifier_names({ padding: :sm, variant: :framed }, :table)
      assert_equal [ :framed ], Table.modifier_names({ padding: :sm, variant: :framed }, :scroll)
      assert_empty Table.modifier_names({ padding: :sm, variant: :framed })
    end
  end
end
