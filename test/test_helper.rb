ENV["RAILS_ENV"] = "test"

require_relative "dummy/config/environment"
require "rails/test_help"

module Lostcoords::Ui
  # The base of every helper test: a view to call helpers on and a parser for what they return.
  class HelperTest < ActiveSupport::TestCase
    private
      def view = @view ||= ApplicationController.new.view_context

      def fragment(html) = Nokogiri::HTML.fragment(html)

      def render(erb) = fragment(view.render(inline: erb))

      # config.lostcoords_ui.delegated_panels set to on for the block. The docs app turns it on.
      def delegated_panels(on)
        options = Engine.config.lostcoords_ui
        was = options.delegated_panels
        options.delegated_panels = on
        yield
      ensure
        options.delegated_panels = was
      end
  end
end
