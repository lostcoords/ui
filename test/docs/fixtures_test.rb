require "test_helper"

class FixturesTest < ActionDispatch::IntegrationTest
  test "the fixture pages the browser specs open render, and no other page does" do
    FixturesController::PAGES.each do |page|
      get "/fixtures/#{page}.html"
      assert_response :success
      assert_includes response.body, "<title>Fixture · lostcoords-ui</title>"
      refute_includes response.body, "data-controller=\"showcase\""
    end

    get "/fixtures/missing.html"
    assert_response :not_found
  end

  test "the machine references list the components, and the docs have no blocks pages" do
    get "/api.json"
    assert_response :success
    reference = JSON.parse(response.body)
    assert_equal KitComponents.all.size, reference.fetch("components").size
    refute reference.key?("blocks")

    get "/llms.txt"
    assert_response :success
    refute_includes response.body, "Blocks"
    get "/blocks.html"
    assert_response :not_found
  end
end
