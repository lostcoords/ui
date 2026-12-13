require "test_helper"

module Lostcoords::Ui
  class ThemeTest < HelperTest
    test "the theme script takes the request's nonce" do
      controller = ApplicationController.new
      controller.request = ActionDispatch::TestRequest.create.tap { |request| request.content_security_policy_nonce_generator = ->(_) { "per-request" } }

      assert_equal "per-request", fragment(controller.view_context.lc_theme_script).at_css("script")["nonce"]
      assert_nil fragment(controller.view_context.lc_theme_script(nonce: false)).at_css("script")["nonce"]
    end

    test "a theme switcher is a toggle group of native radios for system, light and dark" do
      group = fragment(view.lc_theme_switcher).at_css("[data-slot=toggle-group]")
      radios = group.css("input[type=radio]")

      assert_equal "radiogroup", group["role"]
      assert_equal "Theme", group["aria-label"]
      assert group.key?("data-lc-theme-switcher")
      assert_nil group["data-controller"], "the document's listener serves every switcher"
      assert_equal %w[system light dark], radios.map { |radio| radio["value"] }
      assert_equal [ "lc-theme-1" ], radios.map { |radio| radio["name"] }.uniq
      assert_empty group.css("input[checked]"), "without value: the browser checks the stored choice"
      assert_equal %w[System Light Dark], group.css("[data-slot=toggle-group-item]").map { |item| item.text.strip }
    end
  end
end
