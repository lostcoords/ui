require "test_helper"

module Lostcoords::Ui
  class ComponentTest < ActiveSupport::TestCase
    # A component of the test's own, out of the registry again after each test.
    setup do
      @sample = Module.new.tap { |component| def component.name = "Lostcoords::Ui::Sample" }
      @sample.extend(Component)
      @sample.module_eval do
        component helpers: %i[lc_sample lc_sample_to], classes: %w[lc-sample], slots: %w[sample]
        option :size, "Its size", [ :sm, :md, Numeric ], default: :md
        option :label, "Its name", required: true
        option :note, "A translated default", default: -> { "Note" }
        option :hint, "nil means none", default: "Hint", allow_nil: true
        flag :block, "Fills its row"
        option :form_attributes, "Only the form helper's", default: {}, only: :lc_sample_to
        removed :ghost, "variant: :dashed", "0.18.0"
        removed :size, "size: :md", "0.18.5", value: :xxl
      end
    end
    teardown { Component.all.delete(@sample) }

    test "parse fills defaults, checks values and returns the rest as attributes" do
      options, attributes = @sample.parse(label: "A", size: "sm", id: "x", data: { a: 1 })
      assert_equal({ size: :sm, label: "A", note: "Note", hint: "Hint", block: false }, options)
      assert_equal({ id: "x", data: { a: 1 } }, attributes)
      assert_equal 7, @sample.parse(label: "A", size: 7).first[:size]
      assert_equal({ size: :md, label: "A", note: "Note", hint: nil, block: false }, @sample.parse(label: "A", size: nil, note: nil, hint: nil).first, "nil takes the default unless allow_nil:")
      assert_equal "Invalid size: :lg. Expected one of: :sm, :md, Numeric", assert_raises(ArgumentError) { @sample.parse(label: "A", size: :lg) }.message
      assert_equal "missing keyword: :label", assert_raises(ArgumentError) { @sample.parse({}) }.message
    end

    test "a flag takes true, false or nil, and nothing else" do
      assert @sample.parse(label: "A", block: true).first[:block]
      assert_equal false, @sample.parse(label: "A", block: nil).first[:block]
      assert_raises(ArgumentError) { @sample.parse(label: "A", block: "yes") }
    end

    test "an option for one helper is that helper's alone" do
      assert_equal({}, @sample.parse({ label: "A" }, :lc_sample_to).first[:form_attributes])
      assert_equal({ form_attributes: {} }, @sample.parse(label: "A", form_attributes: {}).last)
      assert_equal %i[size label note hint block], @sample.options_for(:lc_sample).map(&:name)
    end

    test "a removed option or value raises with its replacement" do
      assert_equal "ghost: was removed in 0.18.0; use variant: :dashed", assert_raises(ArgumentError) { @sample.parse(label: "A", ghost: true) }.message
      assert_equal "size: :xxl was removed in 0.18.5; use size: :md", assert_raises(ArgumentError) { @sample.parse(label: "A", size: :xxl) }.message
      assert_match "| `lc_sample(size: :xxl)` | `size: :md` |", Component.migration_table("0.18.5")
    end

    test "every helper belongs to one component, and every component's options have a line of docs" do
      helpers = Helpers.ancestors.grep(Module).select { |helper| helper.name&.end_with?("Helper") }.flat_map(&:public_instance_methods).grep(/\Alc_/) - %i[lc_tw]
      helpers.each { |helper| assert Component.for(helper), "#{helper} has no component" }
      (Component.all - [ @sample ]).each do |component|
        component.options.each_value { |option| assert option.doc.present?, "#{component}##{option.name} has no doc" }
      end
    end
  end
end
