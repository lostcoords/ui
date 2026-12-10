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

    # Whether this request is lc_infinite_scroll(id)'s, for the page after the ones shown: the
    # answer can be only the list (its items and its link to the page after), with any
    # <turbo-stream> actions. The page number is in the parameter lc_infinite_scroll's page_param:
    # names, "page" unless given.
    def lc_infinite_scroll_page?(id)
      request&.headers&.[]("Turbo-Frame") == InfiniteScroll.next_frame(id)
    end
  end
end
