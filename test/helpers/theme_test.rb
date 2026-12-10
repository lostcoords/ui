require "test_helper"

module Lostcoords::Ui
  class ThemeTest < HelperTest
    test "the theme script names its storage key and reads it before the first paint" do
      script = fragment(view.lc_theme_script).at_css("script")

      assert_equal "lostcoords_ui:theme", script["data-lc-theme-key"]
      assert_nil script["nonce"]
      assert_includes script.text, "localStorage.getItem(script.dataset.lcThemeKey)"
      assert_includes script.text, "choice = null"
      assert_includes script.text, 'root.getAttribute("data-theme") !== theme'
    end

    test "a saved choice wins over the browser's, and the key and nonce are the app's" do
      script = fragment(view.lc_theme_script(storage_key: "app.theme", choice: :dark, nonce: "abc")).at_css("script")

      assert_equal "app.theme", script["data-lc-theme-key"]
      assert_equal "abc", script["nonce"]
      assert_includes script.text, 'choice = "dark"'
    end

    test "the theme script takes the request's nonce" do
      controller = ApplicationController.new
      controller.request = ActionDispatch::TestRequest.create.tap { |request| request.content_security_policy_nonce_generator = ->(_) { "per-request" } }

      assert_equal "per-request", fragment(controller.view_context.lc_theme_script).at_css("script")["nonce"]
      assert_nil fragment(controller.view_context.lc_theme_script(nonce: false)).at_css("script")["nonce"]
    end

    test "the theme script refuses an unknown choice and a blank key" do
      assert_raises(ArgumentError) { view.lc_theme_script(choice: "sepia") }
      assert_raises(ArgumentError) { view.lc_theme_script(storage_key: "") }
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

    test "a switcher checks the server's value, and two on a page are two groups" do
      html = render('<%= lc_theme_switcher value: :dark, icon_only: true %><%= lc_theme_switcher label: "Appearance" %>')
      first, second = html.css("[data-slot=toggle-group]")

      assert_equal "dark", first.at_css("input[checked]")["value"]
      assert_equal %w[lc-sr-only], first.css("[data-slot=toggle-group-item] > span").map { |span| span["class"] }.uniq
      assert_equal 3, first.css("svg").size
      assert_equal "Appearance", second["aria-label"]
      assert_not_equal first.at_css("input")["name"], second.at_css("input")["name"]
      assert_equal "theme", fragment(view.lc_theme_switcher(name: "theme")).at_css("input")["name"]
    end

    test "a menu switcher is an icon button holding each choice's icon, opening three menu radios" do
      html = render("<%= lc_theme_switcher variant: :menu, value: :light %>")
      wrapper = html.at_css("[data-lc-theme-switcher]")
      trigger = wrapper.at_css("button[aria-haspopup=menu]")

      assert_equal "Theme", trigger["aria-label"]
      assert_equal %w[system light dark], trigger.css("svg.lc-theme-icon").map { |icon| icon["data-lc-theme-icon"] }
      radios = wrapper.css("[role=menu] [role=menuitemradio]")
      assert_equal %w[system light dark], radios.map { |radio| radio["value"] }
      assert_equal %w[false true false], radios.map { |radio| radio["aria-checked"] }
      assert_equal %w[System Light Dark], radios.map { |radio| radio.text.strip }
      assert_equal "lc-theme-1-menu", wrapper.at_css("[role=menu]")["id"]
      assert_equal %w[false false false], fragment(view.lc_theme_switcher(variant: :menu, name: "theme")).css("[role=menuitemradio]").map { |radio| radio["aria-checked"] }
    end

    test "the view transition meta asks Turbo for a transition on same-origin visits" do
      meta = fragment(view.lc_view_transition_meta_tag).at_css("meta")

      assert_equal %w[view-transition same-origin], [ meta["name"], meta["content"] ]
    end
  end
end
