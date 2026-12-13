require "test_helper"

module Lostcoords::Ui
  # Ruby is the reference: it writes spec/cases/expected, and every other implementation is held to
  # those files. UPDATE_CASES=1 bin/test test/conformance_test.rb rewrites them after a change that is meant.
  class ConformanceTest < ActiveSupport::TestCase
    UPDATE = ENV["UPDATE_CASES"].present?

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
          File.write(path, html) if UPDATE && (!File.exist?(path) || File.read(path) != html)

          problems << "#{label} has no #{path}; UPDATE_CASES=1 bin/test test/conformance_test.rb writes it" unless File.exist?(path)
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
      expected = Dir[File.join(Cases::DIRECTORY, "expected", "*.html")].map { File.basename(it, ".html") }
      cases = Cases.names.flat_map { |name| Cases.read(name).fetch("cases").map { "#{name}.#{it['name']}" } }
      stale = expected - cases
      stale.each { File.delete(File.join(Cases::DIRECTORY, "expected", "#{it}.html")) } if UPDATE

      assert_empty stale unless UPDATE
    end

    test "the cases of a component that needs them give each of its options and values" do
      left = Spec.names.select { Component.named(it).cases_required? && Cases.names.include?(it) }.flat_map do |name|
        Cases.uncovered(Component.named(name), Cases.read(name).fetch("cases"), Cases.read(name)["untested"] || []).map { "#{name}: #{it}" }
      end

      assert_empty left, "add a case to spec/cases/<component>.yml that gives each"
    end

    test "the normalizer sorts attributes, collapses whitespace and masks random ids" do
      html = Cases.normalize(%(<div  id="lc-field-AbCd1234" class="a" ><p>One\n   two &amp; <b>three</b></p><input type="text" name="q"></div>))

      assert_equal <<~HTML, html
        <div class="a" id="lc-field-RANDOM">
          <p>
            One two &amp;
            <b>
              three
            </b>
          </p>
          <input name="q" type="text">
        </div>
      HTML
    end
  end
end
