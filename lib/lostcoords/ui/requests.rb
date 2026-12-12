module Lostcoords::Ui
  # What a controller reads from the kit's own requests, so it never needs the names the kit gives
  # its frames. The engine includes it in every controller and makes each method a view helper.
  #
  #   def index
  #     @pagy, @places = pagy(Place.order(:name))
  #     render partial: "places/page" if lc_infinite_scroll_page?("places")
  #   end
  module Requests
    def self.included(base)
      base.helper_method :lc_infinite_scroll_page? if base.respond_to?(:helper_method)
    end

    # What Rails' rate_limit answers with, for `with: :lc_rate_limited`: Retry-After is the limit's
    # window (the longest the person can wait), so the toast says how long and offers Retry when it
    # has passed. A request of a frame or a stream, and one that doesn't ask for HTML, gets a bare
    # 429, which the page reports without losing the form; a visit gets the page you name, or
    # public/429.html where there is one, or a bare 429.
    #
    #   rate_limit to: 10, within: 1.minute, only: :create,
    #     with: -> { lc_rate_limited "errors/too_many_requests", layout: "application" }
    def lc_rate_limited(template = nil, **render_options)
      response.set_header("Retry-After", (@lc_rate_limit_window || 60).to_i.to_s)
      if request.headers["Turbo-Frame"].present? || !request.format.html?
        head :too_many_requests
      elsif template
        render template, status: :too_many_requests, **render_options
      elsif Rails.public_path.join("429.html").file?
        render file: Rails.public_path.join("429.html"), status: :too_many_requests, layout: false
      else
        head :too_many_requests
      end
    end

    # Whether this request is lc_infinite_scroll(id)'s, for the page after the ones shown: the
    # answer can be only the list (its items and its link to the page after), with any
    # <turbo-stream> actions. The page number is in the parameter lc_infinite_scroll's page_param:
    # names, "page" unless given.
    def lc_infinite_scroll_page?(id)
      request&.headers&.[]("Turbo-Frame") == InfiniteScroll.next_frame(id)
    end

    private
      # Remembers the window of the limit that is answering, which Rails keeps from `with:`.
      def rate_limiting(within:, **)
        @lc_rate_limit_window = within
        super
      end
  end
end
