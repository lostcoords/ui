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
        argument :label, "A part's argument", only: :item
        option :size, "A part's own size", %i[lg xl], only: :item
        removed :ghost, "use variant: :dashed", "0.18.0"
        removed :size, "sizes stop at lg", "0.18.5", value: :xxl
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
      assert_equal "size: :xxl was removed in 0.18.5; sizes stop at lg", assert_raises(ArgumentError) { @sample.parse(label: "A", size: :xxl) }.message
    end

    test "a part's options are its own, parsed under its name" do
      assert_equal [ { size: :lg }, { id: "x" } ], @sample.parse({ id: "x" }, :item)
      assert_equal "ghost: was removed in 0.18.0; use variant: :dashed", assert_raises(ArgumentError) { @sample.parse({ ghost: true }, :item) }.message
      assert_equal %i[label], @sample.arguments_for(:item).map(&:name)
      assert_empty @sample.arguments_for(:lc_sample)
    end

    test "every helper belongs to one component, which documents each option and each positional argument" do
      helpers = Helpers.ancestors.grep(Module).select { |helper| helper.name&.end_with?("Helper") }.flat_map(&:public_instance_methods).grep(/\Alc_/)
      helpers.each do |helper|
        owners = Component.all.select { |component| component.helpers.include?(helper) }
        assert_equal 1, owners.size, "#{helper} belongs to #{owners.size} components"
        parameters = Helpers.instance_method(helper).parameters
        positional = parameters.filter_map { |kind, name| name if %i[req opt rest].include?(kind) }
        described = owners.first.arguments_for(helper).map(&:name) - [ :attributes, :block, parameters.assoc(:block)&.last ]
        assert_equal positional, described, "#{helper}'s positional arguments and its component's argument lines"
      end
      (Component.all - [ @sample ]).each do |component|
        (component.options + component.arguments_for).each { |declared| assert declared.doc.present?, "#{component}##{declared.name} has no doc" }
      end
    end
  end
end
