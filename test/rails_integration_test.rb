require "test_helper"
require "open3"

class RailsIntegrationTest < ActiveSupport::TestCase
  test "Rails can register rendering helpers without an asset pipeline or importmap" do
    script = <<~'RUBY'
      require "tmpdir"
      require "fileutils"
      require "rails"
      require "action_controller/railtie"
      require "action_view/railtie"
      require "lostcoords/ui"
      class MinimalApp < Rails::Application
        config.eager_load = false
        config.secret_key_base = "test"
      end
      Dir.mktmpdir do |root|
        FileUtils.mkdir_p(File.join(root, "config/locales"))
        File.write(File.join(root, "config/locales/en.yml"), "en:\n  lostcoords:\n    ui:\n      copy_button:\n        label: Host copy\n")
        MinimalApp.config.root = root
        MinimalApp.initialize!
        abort "unexpected asset pipeline" if MinimalApp.config.respond_to?(:assets)
        abort "unexpected importmap" if MinimalApp.config.respond_to?(:importmap)
        abort "missing helper" unless ActionController::Base.helpers.lc_button("Save").include?("Save")
        abort "host translation overridden" unless ActionController::Base.helpers.lc_copy_button(value: "text").include?("Host copy")
        Rails.application.reloader.reload!
        abort "missing helper after reload" unless ActionController::Base.helpers.lc_icon("check").include?("<svg")
      end
    RUBY
    output, error, status = Open3.capture3("bundle", "exec", "ruby", "-Ilib", "-e", script, chdir: Lostcoords::Ui::Engine.root)
    assert status.success?, "#{output}\n#{error}"
  end

  # The crop replaces the input's file before the form submits, and Active Storage's direct upload
  # reads the input's files as it submits, so all an avatar upload needs is the input's URL.
  test "an avatar upload's input takes Active Storage's direct upload URL" do
    script = <<~'RUBY'
      require "tmpdir"
      require "rails"
      require "action_controller/railtie"
      require "action_view/railtie"
      require "active_storage/engine"
      require "lostcoords/ui"
      class MinimalApp < Rails::Application
        config.eager_load = false
        config.secret_key_base = "test"
        config.logger = Logger.new(nil)
      end
      class User
        include ActiveModel::Model
        attr_accessor :avatar
        def self.name = "User"
      end
      Dir.mktmpdir do |root|
        MinimalApp.config.root = root
        MinimalApp.initialize!
        Rails.application.reload_routes!
        controller = Class.new(ActionController::Base).new
        controller.set_request!(ActionDispatch::TestRequest.create)
        view = controller.view_context
        url = view.rails_direct_uploads_url
        helper = view.lc_avatar_upload(name: "user[avatar]", input_attributes: { direct_upload: true })
        form = view.lc_form_with(model: User.new, url: "/users") { |f| f.avatar_upload(:avatar, person: "Ana", direct_upload: true) }
        [ helper, form ].each do |html|
          input = html[/<input type="file"[^>]*>/]
          abort "no direct upload URL in #{input}" unless input&.include?(%(data-direct-upload-url="#{url}"))
        end
        abort "the form's input is not the attribute's" unless form.include?(%(name="user[avatar]")) && form.include?(%(id="user_avatar"))
      end
    RUBY
    output, error, status = Open3.capture3("bundle", "exec", "ruby", "-Ilib", "-e", script, chdir: Lostcoords::Ui::Engine.root)
    assert status.success?, "#{output}\n#{error}"
  end
end

# The server's half of lc_combobox: the field loads src: into its Turbo frame with the text in q,
# and the response renders lc_combobox_results with the options that match.
class ComboboxResultsIntegrationTest < ActionDispatch::IntegrationTest
  test "the server answers a combobox's frame request with the options that match" do
    get "/combobox/cafes", params: { q: "ko" }, headers: { "Turbo-Frame" => "cafe-results" }

    assert_response :success
    assert_select "turbo-frame#cafe-results[data-slot=combobox-results]", 1
    assert_equal [ "Kohi Kobo", "Komorebi Coffee", "Koffee Mameya" ], css_select("[role=option] [data-slot=combobox-option-label]").map(&:text)
    assert_select "[role=option][data-value=kohi-kobo] [data-slot=combobox-option-label]", "Kohi Kobo"
    assert_select "[role=option][data-value=komorebi-coffee] [data-slot=combobox-option-detail]", "Kichijoji"
  end

  test "a query that matches nothing answers an empty frame, which the field reads as no results" do
    get "/combobox/cafes", params: { q: "zzz" }, headers: { "Turbo-Frame" => "cafe-results" }

    assert_response :success
    assert_select "turbo-frame#cafe-results", 1
    assert_select "[role=option]", 0
  end

  test "the docs page renders a combobox whose frame the response matches" do
    get "/components/combobox"

    assert_response :success
    assert_select "input[role=combobox]#cafe[name='visit[cafe_id]'][aria-controls=cafe-listbox]"
    assert_select "[data-lc-combobox-src='/combobox/cafes.html'] #cafe-listbox > div#cafe-results"
  end
end

# An app turns away the browsers the kit doesn't support with the kit's own list, as Rails takes it.
class AllowBrowserIntegrationTest < ActiveSupport::TestCase
  class PagesController < ActionController::Base
    allow_browser versions: Lostcoords::Ui::BROWSERS, block: -> { head :not_acceptable }
    def show = head(:ok)
  end

  AGENTS = {
    "Mozilla/5.0 (X11; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0" => 406,
    "Mozilla/5.0 (X11; Linux x86_64; rv:129.0) Gecko/20100101 Firefox/129.0" => 406,
    "Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0" => 200,
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1" => 406,
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15" => 200,
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36" => 406,
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36" => 200,
    # Chrome on iOS runs the system WebKit: judged as Safari, by its iOS version, whatever its own.
    "Mozilla/5.0 (iPhone; CPU iPhone OS 16_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0.6367.111 Mobile/15E148 Safari/604.1" => 406,
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0.6367.111 Mobile/15E148 Safari/604.1" => 200,
    "Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/125.0.6422.80 Mobile/15E148 Safari/604.1" => 406,
    "Mozilla/5.0 (iPhone; CPU iPhone OS 16_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/128.0 Mobile/15E148 Safari/605.1.15" => 406,
    "Mozilla/5.0 (iPhone; CPU iPhone OS 16_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 EdgiOS/124.0.2478.50 Mobile/15E148 Safari/605.1.15" => 406,
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/128.0 Mobile/15E148 Safari/605.1.15" => 200,
    # Edge and Samsung Internet read as Chrome, with their Chromium version.
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36 Edg/121.0.2277.83" => 406,
    "Mozilla/5.0 (Linux; Android 13; SM-S901B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36" => 406,
    # Opera reports its own version: 107 is Chromium 121, 108 Chromium 122.
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36 OPR/107.0.0.0" => 406,
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 OPR/108.0.0.0" => 200,
    "Mozilla/5.0 (Windows NT 10.0; Trident/7.0; rv:11.0) like Gecko" => 406
  }.freeze

  test "allow_browser takes Lostcoords::Ui::BROWSERS as it is and turns away each browser below the floor" do
    AGENTS.each do |agent, expected|
      status, = PagesController.action(:show).call(Rack::MockRequest.env_for("/", "HTTP_USER_AGENT" => agent))
      assert_equal expected, status, agent
    end
  end

  test "the contract publishes the floor" do
    assert_equal Lostcoords::Ui::BROWSERS, Lostcoords::Ui::Contract.to_h[:browsers]
  end
end

# lc_infinite_scroll's next page, asked for by the list's frame: the controller can tell
# (lc_infinite_scroll_page?) and answer with only the list.
class InfiniteScrollPageIntegrationTest < ActionDispatch::IntegrationTest
  test "the list's own request gets only the list, and any other request the page" do
    get "/examples/changelog/2", headers: { "Turbo-Frame" => "changelog-next" }

    assert_response :success
    assert_no_match(/<html/, response.body)
    assert_select "#changelog > [data-slot=infinite-scroll-items] > li", 8
    assert_select "#changelog > turbo-frame#changelog-next[src='/examples/changelog/3']", 1

    get "/examples/changelog/2"
    assert_match(/<html/, response.body)
  end
end
