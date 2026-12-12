require "test_helper"

module Lostcoords::Ui
  # The server's answers to a failure the person can fix: an expired session, a rate limit.
  class RequestFailuresTest < ActionDispatch::IntegrationTest
    class FormsController < ActionController::Base
      include RequestFailures
      protect_from_forgery with: :exception
      # No parameters: the CSRF check is the whole request.
      def create = head(:created)
    end

    class LimitedController < ActionController::Base
      rate_limit to: 1, within: 90.seconds, with: :lc_rate_limited, store: ActiveSupport::Cache::MemoryStore.new, only: :plain
      rate_limit to: 1, within: 2.minutes, with: -> { lc_rate_limited "docs/limited" }, store: ActiveSupport::Cache::MemoryStore.new, only: :paged
      def plain = head(:ok)
      def paged = head(:ok)
    end

    setup { ActionController::Base.allow_forgery_protection = true }

    teardown { ActionController::Base.allow_forgery_protection = false }

    test "a Turbo form sent with an expired token gets an empty 422 that says the session expired" do
      with_routing do |set|
        set.draw { post "forms" => "lostcoords/ui/request_failures_test/forms#create" }
        post "/forms", headers: { "X-Turbo-Request-Id" => "abc" }, params: { authenticity_token: "stale" }

        assert_response :unprocessable_content
        assert_equal "session", response.headers["Lc-Failure"]
        assert_empty response.body
      end
    end

    test "a request without Turbo gets the app's public/422.html" do
      with_routing do |set|
        set.draw { post "forms" => "lostcoords/ui/request_failures_test/forms#create" }
        page = Rails.public_path.join("422.html")
        page.write("<h1>Rejected</h1>")
        begin
          post "/forms", params: { authenticity_token: "stale" }
        ensure
          page.delete
        end

        assert_response :unprocessable_content
        assert_nil response.headers["Lc-Failure"]
        assert_includes response.body, "Rejected"
      end
    end

    test "lc_rate_limited sets Retry-After to the limit's window and answers a bare 429" do
      with_routing do |set|
        set.draw { get "plain" => "lostcoords/ui/request_failures_test/limited#plain" }
        get "/plain"
        assert_response :ok
        get "/plain"

        assert_response :too_many_requests
        assert_equal "90", response.headers["Retry-After"]
        assert_empty response.body
      end
    end

    test "a frame's request gets a bare 429 even where a page is named" do
      with_routing do |set|
        set.draw { get "paged" => "lostcoords/ui/request_failures_test/limited#paged" }
        get "/paged"
        get "/paged", headers: { "Turbo-Frame" => "list" }

        assert_response :too_many_requests
        assert_equal "120", response.headers["Retry-After"]
        assert_empty response.body
      end
    end
  end
end
