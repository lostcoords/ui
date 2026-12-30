require "test_helper"

module Lostcoords::Ui
  # Ruby is the reference: it writes spec/cases/expected, and every other implementation is held to
  # those files. bin/spec --expected rewrites them after a change that is meant.
  class ConformanceTest < ActiveSupport::TestCase
    def view = @view ||= Cases.view

    test "every component that needs cases has them" do
      markup = Spec.names.select { Component.named(it).cases_required? }

      assert_empty markup - Cases.names, "add spec/cases/<component>.yml for these (bin/spec --cases <component> writes a start)"
    end

    test "every case's file names its component, and each case a unique name" do
      Cases.names.each do |name|
        file = Cases.read(name)

        assert_equal name, file["component"], "spec/cases/#{name}.yml"
        names = file.fetch("cases").map { it.fetch("name") }
        assert_equal names.uniq, names, "spec/cases/#{name}.yml repeats a case name"
        assert names.all? { it.match?(/\A[a-z0-9]+(-[a-z0-9]+)*\z/) }, "case names are kebab-case: #{names.grep_v(/\A[a-z0-9-]+\z/)}"
      end
    end

    test "each case writes its expected HTML" do
      problems = []
      Cases.names.each do |name|
        Cases.read(name).fetch("cases").each do |kase|
          label = "#{name} #{kase['name']}"
          html = Cases.render(view, kase, name)
          path = Cases.expected_path(name, kase["name"])

          problems << "#{label} has no #{path}; bin/spec --expected writes it" unless File.exist?(path)
          problems << "#{label} no longer writes #{path}" if File.exist?(path) && File.read(path) != html
        rescue StandardError => error
          problems << "#{label}: #{error.class}: #{error.message.lines.first&.strip}"
        end
      end

      assert_empty problems
    end

    test "a case is rendered the same twice, with random ids masked" do
      Cases.names.each do |name|
        Cases.read(name).fetch("cases").each do |kase|
          assert_equal Cases.render(view, kase, name), Cases.render(view, kase, name), "#{name} #{kase['name']}"
        rescue StandardError
          nil # the test above names it
        end
      end
    end

    test "no expected file is left without its case" do
      assert_empty Cases.orphans.map { File.basename(it) }, "bin/spec --expected removes them"
    end

    test "the cases of a component that needs them give each of its options and values" do
      left = Spec.names.select { Component.named(it).cases_required? && Cases.names.include?(it) }.flat_map do |name|
        Cases.uncovered(Component.named(name), Cases.read(name).fetch("cases"), Cases.untested(Cases.read(name))).map { "#{name}: #{it}" }
      end

      assert_empty left, "add a case to spec/cases/<component>.yml that gives each"
    end

    test "every class, slot, attribute and controller a component declares is in some case's HTML, or untested: gives the reason" do
      left = Spec.names.select { Component.named(it).cases_required? && Cases.names.include?(it) }.flat_map do |name|
        Cases.unrendered(name, name).reject { Cases.untested(Cases.read(name)).include?(it) }.map { "#{name}: #{it}" }
      end

      assert_empty left, "add a case to spec/cases/<component>.yml that renders each, or list it under untested: with why"
    end

    test "untested: names an option the component takes or a surface name no case renders" do
      stale = Cases.names.flat_map do |name|
        file = Cases.read(name)
        names = Cases.untested(file)
        next [] if names.empty?

        owner = Component.named(name)
        surface = Cases.unrendered(name, name).to_set
        names.reject { |entry| entry.include?(":") ? surface.include?(entry) : owner.options.any? { it.name.to_s == entry } }.map { "#{name}: #{it}" }
      end

      assert_empty stale, "remove these from untested: (a case renders them now, or nothing declares them)"
    end

    test "every role and ARIA state a component documents is in some case's HTML or a browser spec" do
      left = Spec.names.select { Component.named(it).cases_required? && Cases.names.include?(it) }.flat_map do |name|
        html = Dir[File.join(Cases::DIRECTORY, "expected", "#{name}.*.html")].sort.map { File.read(it) }.join("\n")
        Spec.read(name).fetch("aria", []).map { it.fetch("name") }.reject { it.start_with?("<") }.reject do |aria|
          key, value = aria.split("=", 2)
          html.include?(value ? %(#{key}="#{value}") : "#{key}=") || Cases.browser_specs.include?(aria)
        end.map { "#{name}: #{it}" }
      end

      assert_empty left, "add a case or an interaction that shows each"
    end

    UNTESTED = YAML.safe_load_file(File.expand_path("../spec/untested.yml", __dir__), aliases: false)

    test "every event a component declares is asserted by a browser spec, or spec/untested.yml says why not" do
      declared = Spec.names.flat_map { |name| Spec.read(name).fetch("events", []).map { it.fetch("name") } }
      listed = UNTESTED.fetch("events")
      assert listed.all? { it["why"].to_s.strip.length > 10 }, "give each untested event its reason"

      unasserted = declared.reject { Cases.browser_specs.include?(it) }
      assert_empty unasserted - listed.map { it["name"] }, "assert each in a browser spec, or add it to spec/untested.yml with why"
      assert_empty listed.map { it["name"] } - unasserted, "a spec asserts these now: remove them from spec/untested.yml"
    end

    ERRORS = YAML.safe_load_file(File.expand_path("../spec/errors.yml", __dir__), aliases: false)

    ERRORS.each do |row|
      helper = row.fetch("helper")
      message = row.fetch("error") do
        key = row.fetch("invalid")
        option = Component.for(helper).options_for(helper).find { it.name == key.to_sym }
        value = row.fetch("props").fetch(key)
        "Invalid #{key}: #{value.inspect} for #{helper}. Expected one of: #{option.values.map(&:inspect).join(', ')}"
      end

      test "#{helper} #{row.fetch('args', []).inspect} #{row['props'].inspect} says #{message}" do
        error = assert_raises(ArgumentError) { Cases.render(view, row, nil) }

        # <root> is the checkout the test runs in, so the row holds on any machine.
        assert_equal message.gsub("<root>", Rails.root.to_s.delete_suffix("/test/dummy")), error.message
      end
    end

    Cases::NORMALIZE.fetch("pairs").each do |pair|
      test "the normalizer #{pair['name']}" do
        assert_equal pair.fetch("output"), Cases.normalize(pair.fetch("input"))
      end
    end
  end
end
