require "test_helper"

module Lostcoords::Ui
  class ComponentTest < ActiveSupport::TestCase
    # A component of the test's own, out of the registry again after each test.
    setup do
      @sample = Module.new.tap { |component| def component.name = "Lostcoords::Ui::Sample" }
      @sample.extend(Component)
      @sample.module_eval do
        component helpers: %i[lc_sample lc_sample_to], classes: %w[lc-sample], slots: %w[sample]
        element :span, only: :lc_sample
        element :button, via: :button_to, only: :lc_sample_to
        element :li, option: :as, only: :item
        option :size, "Its size", [ :sm, :md, Numeric ], default: :md
        option :label, "Its name", required: true
        option :note, "A translated default", default: -> { "Note" }
        option :hint, "nil means none", default: "Hint", allow_nil: true
        flag :block, "Fills its row"
        option :form_attributes, "Only the form helper's", default: {}, only: :lc_sample_to
        argument :label, "A part's argument", only: :item
        option :size, "A part's own size", %i[lg xl], only: :item
        option :as, "The part's element", default: nil, only: :item
        option :tone, "Its colour role", %i[default primary], only: :lc_sample_to
        option :list_attributes, "Attributes for its list", default: {}, only: :lc_sample_to
        removed :ghost, "use variant: :dashed", "0.18.0"
        removed :size, "sizes stop at lg", "0.18.5", value: :xxl
      end
    end
    teardown { Component.all.delete(@sample) }

    test "an event is declared with its detail, bubbling and cancelling, and is published by name" do
      @sample.event "lc-sample:change", "It changed", detail: { value: "The new one" }
      @sample.event "lc-sample:before-open", "It is about to open", cancelable: true, bubbles: false
      assert_equal %w[lc-sample:before-open lc-sample:change], @sample.surface.fetch(:events)
      assert_equal({ name: "lc-sample:change", doc: "It changed", detail: { "value" => "The new one" }, bubbles: true, cancelable: false, internal: false }, @sample.events.first.to_h)
      assert_equal({ detail: {}, doc: "It is about to open", bubbles: false, cancelable: true, internal: false }, Component.event_details.fetch("lc-sample:before-open"))
    end

    test "an event is declared once, with a name the contract can hold, and not through events:" do
      @sample.event "lc-sample:change", "It changed"
      assert_raises(ArgumentError) { @sample.event "lc-sample:change", "Again" }
      assert_raises(ArgumentError) { @sample.event "sample-change", "No colon" }
      assert_raises(ArgumentError) { @sample.component events: %w[lc-sample:change] }
    end

    test "parse fills defaults, checks values and returns the rest as attributes" do
      options, attributes = @sample.parse(label: "A", size: "sm", id: "x", data: { a: 1 })
      assert_equal({ size: :sm, label: "A", note: "Note", hint: "Hint", block: false }, options)
      assert_equal({ id: "x", data: { a: 1 } }, attributes)
      assert_equal 7, @sample.parse(label: "A", size: 7).first[:size]
      assert_equal({ size: :md, label: "A", note: "Note", hint: nil, block: false }, @sample.parse(label: "A", size: nil, note: nil, hint: nil).first, "nil takes the default unless allow_nil:")
      assert_equal "Invalid size: :lg for lc_sample. Expected one of: :sm, :md, Numeric", assert_raises(ArgumentError) { @sample.parse(label: "A", size: :lg) }.message
      assert_equal "missing keyword: :label", assert_raises(ArgumentError) { @sample.parse({}) }.message
    end

    test "a flag takes true, false or nil, and nothing else" do
      assert @sample.parse(label: "A", block: true).first[:block]
      assert_equal false, @sample.parse(label: "A", block: nil).first[:block]
      assert_raises(ArgumentError) { @sample.parse(label: "A", block: "yes") }
    end

    test "an option for one helper is that helper's alone" do
      assert_equal({}, @sample.parse({ label: "A" }, :lc_sample_to).first[:form_attributes])
      assert_equal "lc_sample has no form_attributes: option; lc_sample_to takes it", assert_raises(ArgumentError) { @sample.parse(label: "A", form_attributes: {}) }.message
      assert_equal %i[size label note hint block], @sample.options_for(:lc_sample).map(&:name)
    end

    test "a removed option or value raises with its replacement" do
      assert_equal "ghost: was removed in 0.18.0; use variant: :dashed", assert_raises(ArgumentError) { @sample.parse(label: "A", ghost: true) }.message
      assert_equal "size: :xxl was removed in 0.18.5; sizes stop at lg", assert_raises(ArgumentError) { @sample.parse(label: "A", size: :xxl) }.message
    end

    test "a part's options are its own, parsed under its name" do
      assert_equal [ { size: :lg, as: nil }, { id: "x" } ], @sample.parse({ id: "x" }, :item)
      assert_equal "ghost: was removed in 0.18.0; use variant: :dashed", assert_raises(ArgumentError) { @sample.parse({ ghost: true }, :item) }.message
      assert_equal %i[label], @sample.arguments_for(:item).map(&:name)
      assert_empty @sample.arguments_for(:lc_sample)
    end

    test "a keyword no option takes must be an attribute of the element it lands on" do
      attributes = { id: "x", class: "w-full", title: "T", hidden: true, role: "note", onclick: "go()", data: { a: 1 }, aria: { label: "L" }, "data-b": "2", "x-custom": "y", "hx-get": "/" }
      assert_equal attributes, @sample.parse(label: "A", **attributes).last, "global attributes, data:, aria: and any name with a hyphen"
      assert_equal({ formaction: "/x", method: :delete, params: { a: 1 } }, @sample.parse({ label: "A", formaction: "/x", method: :delete, params: { a: 1 } }, :lc_sample_to).last, "the element's own, and button_to's")
      assert_equal({ value: 2 }, @sample.parse({ value: 2 }, :item).last, "an <li>'s value")
      assert_equal({ reversed: true }, @sample.parse({ as: :ol, reversed: true }, :item).last, "the element as: names")

      error = ->(given, taker = :lc_sample) { assert_raises(ArgumentError) { @sample.parse({ label: "A", **given }, taker) }.message }
      assert_equal "lc_sample has no href: option, and href is no attribute of <span>; pass it as data: or aria:", error.(href: "/")
      assert_equal "lc_sample has no wobble: option, and wobble is no attribute of <span>; pass it as data: or aria:", error.(wobble: nil), "a nil raises too"
      assert_equal "lc_sample has no method: option, and method is no attribute of <span>; pass it as data: or aria:", error.(method: :post), "button_to's only where it renders"
      assert_equal "lc_sample_to has no rel: option, and rel is no attribute of <button>; pass it as data: or aria:, or in form_attributes: or list_attributes:", error.({ rel: "x" }, :lc_sample_to)
      assert_equal "lc_sample's item has no wobble: option, and wobble is no attribute of <li>; pass it as data: or aria:", assert_raises(ArgumentError) { @sample.parse({ wobble: 1 }, :item) }.message
    end

    test "an unknown keyword names the option it was likely meant to be" do
      error = ->(given, taker = :lc_sample) { assert_raises(ArgumentError) { @sample.parse({ label: "A", **given }, taker) }.message }
      assert_equal "lc_sample has no sise: option; did you mean size:?", error.(sise: 3), "spelled close"
      assert_equal "lc_sample has no kind: option; did you mean size: :sm?", error.(kind: :sm), "a value of one"
      assert_equal "lc_sample has no full_width: option; did you mean block:?", error.(full_width: true), "the kit's word for it"
      assert_equal "lc_sample has no tone: option; lc_sample_to takes it", error.(tone: :primary), "another helper's"
      assert_equal "lc_sample has no expanded: option; did you mean aria: { expanded: true }?", error.(expanded: true), "a state by its ARIA name"
      assert_equal "lc_sample_to has no list: option; did you mean list_attributes:?", error.({ list: { id: "l" } }, :lc_sample_to), "a part's attributes"
    end

    test "reference describes a helper as plain data, sorted" do
      reference = @sample.reference(:lc_sample_to)
      assert_equal({ tags: %w[button], option: nil, via: %w[button_to] }, reference[:element])
      assert_equal %w[block form_attributes hint label list_attributes note size tone], reference[:options].map { it[:name] }
      assert_equal({ name: "size", doc: "Its size", flag: false, required: false, default: "md", values: [ "sm", "md", { type: "number" } ], only: [] }, reference[:options].find { it[:name] == "size" })
      assert_equal({ name: "block", doc: "Fills its row", flag: true, required: false, default: false, values: nil, only: [] }, reference[:options].first)
      assert_equal({ name: "label", doc: "Its name", flag: false, required: true, default: nil, values: nil, only: [] }, reference[:options].find { it[:name] == "label" })
      assert_equal "Note", reference[:options].find { it[:name] == "note" }[:default], "a translated default in English"
      assert_equal %w[lc_sample_to], reference[:options].find { it[:name] == "tone" }[:only]
      assert_equal [ { name: "ghost", value: nil, instead: "use variant: :dashed", removed_in: "0.18.0" }, { name: "size", value: "xxl", instead: "sizes stop at lg", removed_in: "0.18.5" } ], reference[:removed]
      assert_equal({ tags: %w[li], option: "as", via: [] }, @sample.reference(:item)[:element])
      assert_nothing_raised { JSON.generate(reference) }
    end

    test "every helper and part that takes keywords declares the element they land on" do
      helpers = Helpers.ancestors.grep(Module).select { |helper| helper.name&.end_with?("Helper") }.flat_map(&:public_instance_methods).grep(/\Alc_/)
      takers = helpers.select { |helper| Helpers.instance_method(helper).parameters.any? { |kind, _| kind == :keyrest } }.map { [ Component.for(it), it ] }
      parts = Dir[File.expand_path("../{app/helpers/lostcoords/ui,lib/lostcoords/ui}/*.rb", __dir__)].flat_map do |path|
        File.read(path).scan(/(\w+)\.parse\(\w+, :(\w+)\)/).map { |name, taker| [ Lostcoords::Ui.const_get(name), taker.to_sym ] }
      end
      assert_operator parts.size, :>, 10
      (takers + parts).each { |component, taker| assert component.element_for(taker), "#{component} declares no element for #{taker}" }
      Component.all.flat_map(&:elements).each { |element| assert element.via.all? { Component::Html::VIA.key?(it) || Component.for(it) }, "#{element.via} is no helper" }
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

    # A slot is its component's name, its lc- class without the prefix (lc_copy_button's is copy),
    # or, for a component with no class of its own, its helper's (lc_toggle_group's is toggle-group),
    # then the part: list-item-title, nav-list-link.
    test "every slot is its component's name, or that name and a part" do
      (Component.all - [ @sample ]).each do |component|
        blocks = component.surface[:classes].reject { it.include?("--") }.map { it.delete_prefix("lc-") }
        names = blocks.presence || component.helpers.map { it.to_s.delete_prefix("lc_").tr("_", "-") }
        component.surface[:slots].each do |slot|
          assert names.any? { slot == it || slot.start_with?("#{it}-") }, "#{component}'s slot #{slot} starts with none of #{names.join(', ')}"
        end
      end
    end
  end
end
