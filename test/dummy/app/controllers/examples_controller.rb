# Pages a docs example loads from the static export: a lazy frame's content, a polled frame's and
# each page of an infinite list. Each is a page of its own, as a host's would be.
class ExamplesController < ApplicationController
  layout "example"

  def lazy_frame
  end

  def build_status
  end

  def changelog
    raise ActionController::RoutingError, "Not found" unless DocsChangelog.pages.include?(params[:page].to_i)
  end
end
