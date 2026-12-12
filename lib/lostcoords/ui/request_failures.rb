module Lostcoords::Ui
  # What a controller answers when a request fails for a reason the person can fix by reloading.
  # Include it in ApplicationController:
  #
  #   class ApplicationController < ActionController::Base
  #     include Lostcoords::Ui::RequestFailures
  #   end
  #
  # A form sent after its CSRF token expired (a tab left open overnight, a session that ended)
  # raises ActionController::InvalidAuthenticityToken, which Rails turns into a 422 that renders
  # public/422.html. Left like that, Turbo shows that page in place of the form and what was typed
  # is gone. This answers a Turbo request with an empty 422 and `Lc-Failure: session`, so the page
  # keeps the form and the toast of lc_toast_region(requests: true) says the session expired and
  # offers Reload (a form with lc_form_with draft: gets what it held back). Any other request
  # (no Turbo, no script) gets public/422.html as before.
  module RequestFailures
    extend ActiveSupport::Concern

    FAILURE_HEADER = "Lc-Failure".freeze

    included do
      rescue_from ActionController::InvalidAuthenticityToken, with: :lc_session_expired
    end

    private
      def lc_session_expired
        if request.headers["X-Turbo-Request-Id"].present?
          response.set_header(FAILURE_HEADER, "session")
          head :unprocessable_entity
        elsif Rails.public_path.join("422.html").file?
          render file: Rails.public_path.join("422.html"), status: :unprocessable_entity, layout: false
        else
          head :unprocessable_entity
        end
      end
  end
end
