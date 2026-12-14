ENV["RAILS_ENV"] = "test"

# COVERAGE=1 bin/test: line and branch coverage of lib/ and app/, printed at the end and held to test/coverage_floor.yml
# (bin/ci runs it so; the floor sits just under today's number and goes up when a test lifts it).
if ENV["COVERAGE"]
  require "simplecov"
  require_relative "coverage_config"
  SimpleCov.start do
    KitCoverage.configure(self)
    # bin/test runs the suite in four parts side by side (Ruby loses what a part has covered when the whole runs in one
    # process), each writing its own result under coverage/<name>/ (parts that shared one file overwrote each other's
    # report), which bin/test merges (SimpleCov.collate) and holds to the floor.
    name = ENV.fetch("COVERAGE_NAME", "ruby")
    command_name name
    coverage_dir "coverage/#{name}"
    merge_timeout 3600
  end
  # A test that starts another Ruby (bin/build, the generators) would write its own, partial result over this one.
  ENV.delete("COVERAGE")
  ENV.delete("COVERAGE_FLOOR")
end

require_relative "dummy_lock"
DummyLock.shared { require_relative "dummy/config/environment" }
require "rails/test_help"

class ActiveSupport::TestCase
  # Runs the block with config.lostcoords_ui.allow set to these entries (the kit's one allowlist).
  def with_allow(entries)
    config = Lostcoords::Ui::Engine.config.lostcoords_ui
    before = config.allow
    config.allow = entries
    yield
  ensure
    config.allow = before
  end
end

module Lostcoords::Ui
  # The base of every helper test: a view to call helpers on and a parser for what they return.
  class HelperTest < ActiveSupport::TestCase
    private
      def view = @view ||= ApplicationController.new.view_context

      def fragment(html) = Nokogiri::HTML.fragment(html)

      def render(erb) = fragment(view.render(inline: erb))
  end
end

# The docs tests read the site's pages. Rendering is most of what they cost (a component page takes a second), and
# every test that swept the pages rendered them again: the pass was a dozen sweeps of the site. Kiln shares each
# page's response for the length of a build (Kiln.render, which DocsMarkdown and DocsSearch read through), so a test
# that includes this module holds the build open while it runs, and docs_page parses each page once for the process.
# kiln_build starts and ends builds of its own, which clear the shared pages; they render again on the next read.
module DocsPages
  PARSED = {}

  def self.included(base)
    base.setup { Kiln.instance_variable_set(:@building, true) }
    base.teardown { Kiln.instance_variable_set(:@building, nil) }
  end

  # The page at a path as Nokogiri parsed it, for assert_select and css_select.
  def docs_page(path) = PARSED[path] ||= Nokogiri::HTML5(Kiln.render(path))
end
