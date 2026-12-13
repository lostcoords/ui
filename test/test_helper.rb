ENV["RAILS_ENV"] = "test"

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
