require "test_helper"
require "rails/generators/test_case"
require "generators/lostcoords_ui/gallery/gallery_generator"
require "lostcoords/ui/test/view_assertions"

class GalleryGeneratorTest < Rails::Generators::TestCase
  include Lostcoords::Ui::Test::ViewAssertions

  tests LostcoordsUi::Generators::GalleryGenerator
  destination Rails.root.join("tmp/generators/gallery")
  setup do
    prepare_destination
    FileUtils.mkdir_p(File.join(destination_root, "config"))
    File.write(File.join(destination_root, "config/routes.rb"), "Rails.application.routes.draw do\nend\n")
  end

  test "installs only a development route and keeps edits on rerun" do
    run_generator
    path = File.join(destination_root, "app/views/ui_gallery/show.html.erb")
    File.write(path, "Local examples")
    run_generator
    assert_equal "Local examples", File.read(path)
    assert_file "config/routes.rb", <<~RUBY
      Rails.application.routes.draw do
        get "/__development__/ui", to: "ui_gallery#show" if Rails.env.development?
      end
    RUBY
    assert_file "app/controllers/ui_gallery_controller.rb", /head :not_found unless Rails.env.development\?/
  end

  test "the example renders with the installed kit and passes view checks" do
    run_generator
    assert_lc_views(root: destination_root)
    html = ApplicationController.render(inline: File.read(File.join(destination_root, "app/views/ui_gallery/show.html.erb")))
    assert_equal 1, Nokogiri::HTML5.fragment(html).css(".lc-page > header h1").size
    assert_includes html, 'href="#workshop"'
    assert_includes html, 'id="workshop"'
    assert_includes html, "lc-theme-switcher"
  end
end
