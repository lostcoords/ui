# Whole pages for the browser specs of what a page owns: the dock, the docked nav list and the app
# header, and a phone's sheets over a page (a form in each, and the tri-state over a map). In no navigation or search; the kit's helpers are the whole of each.
class FixturesController < ApplicationController
  layout "fixture"

  PAGES = %w[shell tabs header sheets].freeze

  def show
    raise ActionController::RoutingError, "Not found" unless PAGES.include?(params[:page])

    render params[:page]
  end
end
