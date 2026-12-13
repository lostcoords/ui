require "test_helper"

module Lostcoords::Ui
  class SpecTest < ActiveSupport::TestCase
    # Components of the test's own, out of the registry again after each test.
    teardown { (@probes || []).each { Component.all.delete(it) } }

    def probe(name)
      Module.new.tap { |component| component.define_singleton_method(:name) { "Lostcoords::Ui::#{name}" } }.extend(Component).tap { (@probes ||= []) << it }
    end

    test "a component read from its file declares what the file says" do
      loaded = probe("Probe")
      Spec.apply(loaded, YAML.safe_load(<<~YAML))
        component: probe
        helpers: [lc_probe, lc_probe_to]
        classes: [lc-probe]
        slots: [probe]
        variables: ["--lc-probe-ink"]
        elements:
          - { tags: [span], only: lc_probe }
          - { tags: [button], via: button_to, only: lc_probe_to }
          - { tags: [li], option: as, only: item }
        arguments:
          - { name: label, doc: "A part's argument", only: item }
        options:
          - { name: size, doc: "A name or a number", values: [sm, md, { type: number }], default: md }
          - { name: label, doc: "Its name", required: true, only: lc_probe }
          - { name: note, doc: "A translated default", default: { t: "lostcoords.ui.carousel.position", with: { index: "%{index}", count: "%{count}" } } }
          - { name: hint, doc: "nil means none", default: { string: "Hint" }, allow_nil: true }
          - { name: levels, doc: "A range", default: { range: [2, 3] } }
          - { name: rests, doc: "A list", values: [[peek, full], fit] }
          - { name: block, doc: "Fills its row", flag: true }
          - { name: form_attributes, doc: "Only the form helper's", default: {}, only: lc_probe_to }
        removed:
          - { name: ghost, instead: "use variant: :dashed", version: "0.18.0" }
          - { name: size, value: xxl, instead: "sizes stop at lg", version: "0.18.5" }
        deprecated:
          - { name: size, value: xs, instead: "use size: :sm", version: "0.99.0" }
        events:
          - { name: "lc-probe:change", doc: Changed, detail: { value: "The value" }, cancelable: true }
          - { name: "lc-probe:ready", doc: Ready, bubbles: false, internal: true }
        pattern: { slug: tabs, title: Tabs }
        keyboard: [{ keys: [ArrowLeft, ArrowRight], action: Moves }]
        aria: [{ name: "role=tablist", doc: "The row" }]
      YAML

      assert_equal %i[lc_probe lc_probe_to], loaded.helpers
      assert_equal %w[lc-probe:change lc-probe:ready], loaded.events.map(&:name)
      assert_equal [ true, false ], loaded.events.map(&:bubbles).then { [ it.first, it.last ] }
      assert_equal %w[sm md number], loaded.values(:size).map(&:to_s).map { it == "Numeric" ? "number" : it }
      assert_equal 1, loaded.removals.count { it.name == :size }
      assert_equal I18n.t("lostcoords.ui.carousel.position", index: "%{index}", count: "%{count}"), loaded.parse({ label: "x" }).first[:note]
      assert_equal "Hint", loaded.parse({ label: "x" }).first[:hint]
      assert_equal 2..3, loaded.parse({ label: "x" }).first[:levels]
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

    test "each file in spec/components is in YAML.dump's style, under its header comment" do
      assert_not_empty Spec.names
      Spec.names.each do |name|
        header, body = File.read(Spec.path(name)).split("\n", 2)

        assert header.start_with?("# #{name}: "), "spec/components/#{name}.yml starts with its header comment"
        assert_equal YAML.dump(YAML.safe_load(body)).delete_prefix("---\n"), body, "spec/components/#{name}.yml is not in YAML.dump's style; write it as the dump would"
        assert Component.all.any? { it.name.demodulize.underscore == name }, "spec/components/#{name}.yml has no component"
      end
    end

    test "an option with no values or flag names its TypeScript type, and no other does" do
      Spec.names.each do |name|
        Array(Spec.read(name)["options"]).each do |option|
          free = !option["flag"] && !option["values"]

          assert_equal free, option.key?("type"), "spec/components/#{name}.yml #{option['name']}: type: is for an option with no values: and no flag"
        end
      end
    end

    test "arguments are the helper's positional arguments in Ruby's order (and a block argument, which Ruby may yield to)" do
      view = Cases.view
      Spec.names.each do |name|
        component = Component.named(name)
        data = Spec.read(name)
        component.helpers.each do |helper|
          parameters = view.method(helper).parameters
          positional = parameters.select { |kind, _| %i[req opt rest].include?(kind) }.map { |_, parameter| parameter.to_s }
          declared = component.arguments_for(helper).map { it.name.to_s } - %w[attributes block] - parameters.select { |kind, _| kind == :block }.map { |_, parameter| parameter.to_s }

          assert_equal positional.first(declared.size), declared, "#{helper}'s arguments in spec/components/#{name}.yml are not its signature's #{positional.inspect}"
          required = Array(data["arguments"]).select { Array(it["only"]).empty? || Array(it["only"]).include?(helper.to_s) }.select { it["required"] }.map { it["name"] }
          missing = parameters.select { |kind, _| kind == :req }.map { |_, parameter| parameter.to_s } - required

          assert_empty missing, "#{helper}'s required arguments are required: true in spec/components/#{name}.yml"
        end
      end
    end

    test "a component says typescript among its renderers when the core has its module" do
      Spec.names.each do |name|
        module_file = File.join(Typescript::COMPONENTS, "#{name}.tsx")

        assert_equal File.file?(module_file), Component.named(name).renderers.include?("typescript"), "spec/components/#{name}.yml: renderers: must list typescript exactly when packages/ui/jsx/components/#{name}.tsx exists"
      end
    end
  end
end
