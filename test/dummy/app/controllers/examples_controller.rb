# Pages a docs example loads from the static export: a lazy frame's content, a polled frame's and
# each page of an infinite list. Each is a page of its own, as a host's would be.
class ExamplesController < ApplicationController
  layout "example"

  def lazy_frame
  end

  def build_status
  end

  # The frame the focus_on_load: example loads on demand, so the field takes focus when the reader
  # asked for it and never as the docs page arrives.
  def note_form
  end

  def project_settings
  end

  # The items a menu loads as it first opens.
  def menu_items
  end

  # A page of a list asked for by the list itself is only that list, with no layout; the static
  # export has the whole page, which the list reads the same way.
  def changelog
    raise ActionController::RoutingError, "Not found" unless DocsChangelog.pages.include?(params[:page].to_i)

    render partial: "showcase/specimens/infinite_scroll" if lc_infinite_scroll_page?("changelog")
  end
end
