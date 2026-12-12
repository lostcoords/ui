require "test_helper"

module Lostcoords::Ui
  class ThemeTest < HelperTest
    test "the theme script names its storage key and reads it before the first paint" do
      script = fragment(view.lc_theme_script).at_css("script")

      assert_equal "lostcoords_ui:theme", script["data-lc-theme-key"]
      assert_nil script["nonce"]
      assert_includes script.text, "localStorage.getItem(data.lcThemeKey)"
      assert_includes script.text, "choice = null"
      assert_includes script.text, 'root.getAttribute("data-theme") !== theme'
      assert_nil script["data-lc-theme-default"], "system needs no default of its own"
      assert_not script.key?("data-lc-theme-dark-reader")
      assert_empty fragment(view.lc_theme_script).css("meta")
    end

    test "default: light keeps a reader who never chose off the device's appearance" do
      script = fragment(view.lc_theme_script(default: :light)).at_css("script")

      assert_equal "light", script["data-lc-theme-default"]
      assert_includes script.text, "choice = data.lcThemeDefault || \"system\""
      assert_raises(ArgumentError) { view.lc_theme_script(default: :sepia) }
    end

    test "force: puts the page's own theme in a meta before the script, which reads it first" do
      html = fragment(view.lc_theme_script(force: :light))
      meta, script = html.element_children

      assert_equal %w[meta script], [ meta.name, script.name ]
      assert_equal %w[lc-theme light], [ meta["name"], meta["content"] ]
      assert_includes script.text, "var theme = forced ? forced.content"
      assert_raises(ArgumentError) { view.lc_theme_script(force: :system) }
    end

    test "dark_reader: lets Dark Reader's dark mode turn the dark theme on" do
      script = fragment(view.lc_theme_script(dark_reader: true)).at_css("script")

      assert script.key?("data-lc-theme-dark-reader")
      assert_includes script.text, 'root.getAttribute("data-darkreader-scheme") === "dark"'
    end

    test "a toggle is one icon button named Dark theme, pressed while dark, holding a moon and a sun" do
      button = fragment(view.lc_theme_switcher(variant: :toggle)).at_css("button")

      assert_equal "toggle", button["data-lc-theme-switcher"]
      assert_equal "Dark theme", button["aria-label"]
      assert_equal "false", button["aria-pressed"]
      assert_equal "button", button["type"]
      assert_includes button["class"], "lc-icon-button"
      assert_equal %w[moon sun], button.css("svg.lc-theme-icon").map { |icon| icon["data-lc-theme-icon"] }
      assert_equal "true", fragment(view.lc_theme_switcher(variant: :toggle, value: :dark)).at_css("button")["aria-pressed"]
      assert_equal "Night", fragment(view.lc_theme_switcher(variant: :toggle, label: "Night")).at_css("button")["aria-label"]
    end

    test "a switch is a menu checkbox drawn as a switch row, checked while dark" do
      html = render("<%= lc_menu(id: 'settings', label: 'Settings') { lc_theme_switcher(variant: :switch, value: :dark) } %>")
      item = html.at_css("[role=menu] [role=menuitemcheckbox]")

      assert_equal "switch", item["data-lc-theme-switcher"]
      assert_equal "true", item["aria-checked"]
      assert_includes item["class"], "lc-menu-item--switch"
      assert_equal "Dark theme", item.text.strip
    end

    test "persist_url: sits on the element of each variant that a pick comes from" do
      url = "/preferences/theme"

      assert_equal url, fragment(view.lc_theme_switcher(persist_url: url)).at_css("[data-lc-theme-switcher]")["data-lc-theme-persist-url"]
      assert_equal url, fragment(view.lc_theme_switcher(variant: :menu, persist_url: url)).at_css("[data-lc-theme-switcher]")["data-lc-theme-persist-url"]
      assert_equal url, fragment(view.lc_theme_switcher(variant: :toggle, persist_url: url)).at_css("button[data-lc-theme-switcher]")["data-lc-theme-persist-url"]
      assert_equal url, render("<%= lc_menu(id: 'settings', label: 'Settings') { lc_theme_switcher(variant: :switch, persist_url: '#{url}') } %>").at_css("[data-lc-theme-switcher=switch]")["data-lc-theme-persist-url"]
      assert_nil fragment(view.lc_theme_switcher).at_css("[data-lc-theme-switcher]")["data-lc-theme-persist-url"]
    end

    test "the theme-color meta the kit keeps on the page's background" do
      meta = fragment(view.lc_theme_color_meta_tag).at_css("meta")

      assert_equal [ "theme-color", "#ffffff", "" ], [ meta["name"], meta["content"], meta["data-lc-theme-color"] ]
      assert_equal "#f2f2f7", fragment(view.lc_theme_color_meta_tag(content: "#f2f2f7")).at_css("meta")["content"]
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
      assert_equal "named", meta["data-lc-view-transition"]
      assert_equal "crossfade", fragment(view.lc_view_transition_meta_tag(crossfade: true)).at_css("meta")["data-lc-view-transition"]
    end
  end
end
