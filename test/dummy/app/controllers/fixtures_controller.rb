# Whole pages for the browser specs of what a page owns: the dock, the docked nav list and the app
# header, and a phone's sheets over a page (a form in each, and the tri-state over a map). In no navigation or search; the kit's helpers are the whole of each.
class FixturesController < ApplicationController
  layout "fixture"

  PAGES = %w[shell tabs header sheets].freeze

  def show
    raise ActionController::RoutingError, "Not found" unless PAGES.include?(params[:page])

    expires_now if Rails.env.development? && params[:page] == "sheets"
    render params[:page]
  end

  # Keeps what a phone recorded on fixtures/sheets, for reading the keyboard and the sheet frame
  # by frame. Only in development, where the phone reaches it through the preview.
  skip_forgery_protection only: :trace

  def trace
    return head :not_found unless Rails.env.development?

    label = params[:label].to_s.gsub(/[^\w-]+/, "-").first(40)
    folder = Rails.root.join("tmp/traces")
    FileUtils.mkdir_p(folder)
    name = "#{Time.current.strftime("%Y%m%d-%H%M%S")}-#{label.presence || "trace"}.json"
    File.binwrite(folder.join(name), request.raw_post)
    render plain: name
  end
end
