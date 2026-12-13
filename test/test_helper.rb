ENV["RAILS_ENV"] = "test"

# COVERAGE=1 bin/test: line and branch coverage of lib/ and app/, printed at the end and held to test/coverage_floor.yml
# (bin/ci runs it so; the floor sits just under today's number and goes up when a test lifts it).
if ENV["COVERAGE"]
  require "simplecov"
  require "yaml"
  floor = YAML.safe_load_file(File.expand_path("coverage_floor.yml", __dir__)).fetch("ruby")
  SimpleCov.start do
    root File.expand_path("..", __dir__)
    enable_coverage :branch
    track_files "{lib,app}/**/*.rb"
    add_filter %r{\A/(?:.*/)?(test|bin|spec|docs|node_modules|packages)/}
    minimum_coverage line: floor.fetch("line"), branch: floor.fetch("branch") unless ENV["COVERAGE_FLOOR"].to_s.empty?
    # bin/test runs the suite in three parts (Ruby loses what a part has covered when the whole runs in one process),
    # which SimpleCov merges.
    command_name ENV.fetch("COVERAGE_NAME", "ruby")
    merge_timeout 3600
  end
  # A test that starts another Ruby (bin/build, the generators) would write its own, partial result over this one.
  ENV.delete("COVERAGE")
  ENV.delete("COVERAGE_FLOOR")
end

require_relative "dummy/config/environment"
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
