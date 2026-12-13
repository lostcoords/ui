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
        Cases.uncovered(Component.named(name), Cases.read(name).fetch("cases"), Cases.read(name)["untested"] || []).map { "#{name}: #{it}" }
      end

      assert_empty left, "add a case to spec/cases/<component>.yml that gives each"
    end

    ERRORS = YAML.safe_load_file(File.expand_path("../spec/errors.yml", __dir__), aliases: false)

    ERRORS.each do |row|
      test "#{row['helper']} #{row['props'].inspect} says #{row['error']}" do
        error = assert_raises(ArgumentError) { I18n.with_locale(:en) { view.public_send(row["helper"], *row["args"], **row["props"].symbolize_keys) } }

        assert_equal row["error"], error.message
      end
    end

    Cases::NORMALIZE.fetch("pairs").each do |pair|
      test "the normalizer #{pair['name']}" do
        assert_equal pair.fetch("output"), Cases.normalize(pair.fetch("input"))
      end
    end
  end
end
