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
    source = File.read(File.join(destination_root, "app/views/ui_gallery/show.html.erb"))
    directory = ApplicationController.render(inline: source)
    detail = ApplicationController.renderer.new("QUERY_STRING" => "example=workshop").render(inline: source)
    [ directory, detail ].each do |html|
      assert_equal 1, Nokogiri::HTML5.fragment(html).css(".lc-page > header h1").size
      assert_includes html, "lc-theme-switcher"
    end
    assert_includes directory, 'href="?example=desk"'
    desk = ApplicationController.renderer.new("QUERY_STRING" => "example=desk").render(inline: source)
    rows = Nokogiri::HTML5.fragment(desk).css("li")
    assert_equal 4, rows.size
    rows.each do |row|
      trigger = row.at_css("button[data-lc-dialog-open]")
      assert_includes trigger["class"].split, "rounded-md"
      assert_equal row.at_css("dialog")["id"], trigger["data-lc-dialog-open"]
    end
    assert_includes directory, 'href="?example=workshop"'
    assert_not_includes directory, "Reservation code"
    assert_includes detail, "lc-page--article"
    assert_includes detail, "Reservation code"
    assert_includes detail, 'href="?example=directory"'
  end
end
