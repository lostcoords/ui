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
