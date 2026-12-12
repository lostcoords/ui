require "test_helper"

module Lostcoords::Ui
  class SpecTest < ActiveSupport::TestCase
    # Components of the test's own, out of the registry again after each test.
    teardown { (@probes || []).each { Component.all.delete(it) } }

    def probe(name)
      Module.new.tap { |component| component.define_singleton_method(:name) { "Lostcoords::Ui::#{name}" } }.extend(Component).tap { (@probes ||= []) << it }
    end

    def declare(component)
      component.module_eval do
        component helpers: %i[lc_probe lc_probe_to], classes: %w[lc-probe], slots: %w[probe], variables: %w[--lc-probe-ink]
        element :span, only: :lc_probe
        element :button, via: :button_to, only: :lc_probe_to
        element :li, option: :as, only: :item
        argument :label, "A part's argument", only: :item
        option :size, "A name or a number", [ :sm, :md, Numeric ], default: :md
        option :label, "Its name", required: true, only: :lc_probe
        option :note, "A translated default", default: -> { Support.t("lostcoords.ui.carousel.position", index: "%{index}", count: "%{count}") }
        option :hint, "nil means none", default: "Hint", allow_nil: true
        option :html, "Markup", [ ActiveSupport::SafeBuffer, Integer ], default: nil
        option :levels, "A range", default: 2..3
        option :rests, "A list", [ %i[peek full], :fit ]
        option :ratio, "A float", [ Numeric ], default: 0.2
        flag :block, "Fills its row"
        option :form_attributes, "Only the form helper's", default: {}, only: :lc_probe_to
        removed :ghost, "use variant: :dashed", "0.18.0"
        removed :size, "sizes stop at lg", "0.18.5", value: :xxl
        deprecated :size, "use size: :sm", "0.99.0", value: :xs
        event "lc-probe:change", "Changed", detail: { value: "The value", option: "The option or null" }, cancelable: true
        event "lc-probe:ready", "Ready", bubbles: false, internal: true
        pattern "tabs"
        key %w[ArrowLeft ArrowRight], "Moves"
        aria "role=tablist", "The row"
      end
    end

    test "a component read from its file declares what its DSL did" do
      dsl = probe("Probe").tap { declare(it) }
      file = YAML.safe_load(Spec.dump(dsl))
      loaded = probe("Probe")
      Spec.apply(loaded, file)

      assert_equal dsl.helpers, loaded.helpers
      assert_equal dsl.surface, loaded.surface
      assert_equal dsl.accessibility, loaded.accessibility
      assert_equal dsl.events, loaded.events
      assert_equal %w[lc-probe:change lc-probe:ready], loaded.events.map(&:name)
      %i[lc_probe lc_probe_to item].each { assert_equal JSON.parse(dsl.reference(it).to_json), JSON.parse(loaded.reference(it).to_json) }
      assert_equal dsl.options.map { [ it.name, it.values.inspect, it.required, it.allow_nil, it.only ] }, loaded.options.map { [ it.name, it.values.inspect, it.required, it.allow_nil, it.only ] }
      given = { label: "x" }
      assert_equal dsl.parse(given).first.except(:note), loaded.parse(given).first.except(:note)
      assert_equal I18n.t("lostcoords.ui.carousel.position", index: "%{index}", count: "%{count}"), loaded.parse(given).first[:note]
    end

    test "a file's strings are symbols unless spelled as strings, and a bad spelling raises" do
      component = probe("Probe")
      Spec.apply(component, { "component" => "probe", "elements" => [ { "tags" => [ "span" ] } ], "options" => [
        { "name" => "tone", "doc" => "x", "values" => %w[a b], "default" => "b" },
        { "name" => "key", "doc" => "x", "default" => { "string" => "q" } },
        { "name" => "none", "doc" => "x", "values" => %w[a], "default" => nil }
      ] })

      assert_equal({ tone: :b, key: "q", none: nil }, component.parse({}).first)
      assert_raises(ArgumentError) { Spec.apply(probe("Probe"), { "component" => "probe", "options" => [ { "name" => "x", "doc" => "x", "default" => { "bogus" => 1 } } ] }) }
      assert_raises(ArgumentError) { Spec.apply(probe("Probe"), { "component" => "probe", "options" => [ { "name" => "x", "doc" => "x", "values" => [ { "type" => "ghost" } ] } ] }) }
    end

    test "a helper's own declarations replace its file's, as an ejected copy written before the move needs" do
      component = probe("Badge") # kit has spec/components/badge.yml
      assert_equal %i[tone shape], component.options.map(&:name)
      component.module_eval do
        component helpers: :lc_badge
        element :span
        option :only_mine, "Mine"
      end

      assert_equal %i[only_mine], component.options.map(&:name)
      assert_empty component.removals
    end

    test "dumping a loaded component and loading the dump declares the same, events included" do
      Spec.names.each do |name|
        component = Component.named(name)
        copy = probe("Copy#{name.camelize}")
        Spec.apply(copy, YAML.safe_load(Spec.dump(component)))

        assert_equal component.events, copy.events, name
        assert_equal component.surface, copy.surface, name
        assert_equal component.helpers, copy.helpers, name
        component.helpers.each { |helper| assert_equal JSON.parse(component.reference(helper).to_json), JSON.parse(copy.reference(helper).to_json), "#{name} #{helper}" }
      end
    end

    test "each file in spec/components is its component's canonical dump" do
      assert_not_empty Spec.names
      Spec.names.each do |name|
        component = Component.all.find { it.name.demodulize.underscore == name } or flunk("spec/components/#{name}.yml has no component")
        assert_equal File.read(Spec.path(name)), Spec.dump(component), "spec/components/#{name}.yml is not what bin/spec --dump writes for it; edit the file in that style"
      end
    end
  end
end
