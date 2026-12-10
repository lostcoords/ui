require "test_helper"

module Lostcoords::Ui
  class ModulePreloadTest < HelperTest
    test "the head's script preloads application.js and every module it imports, however deep, and no lazy controller" do
      modules = preloaded(render("<%= lc_module_preload_tags %>").at_css("script"))

      assert_equal "application", modules.first
      assert_includes modules, "@hotwired/turbo-rails"
      assert_includes modules, "lostcoords/ui/helpers/tooltip", "imported by lostcoords/ui, which application.js imports"
      assert_includes modules, "lostcoords/ui/helpers/place", "imported by the tooltip helper"
      assert_includes modules, "controllers/lc_scroll_keeper_controller", "registered up front by controllers/index.js"
      assert_not_includes modules, "controllers/lc_dialog_controller"
    end

    test "the body's script preloads the controllers the page names and their imports, less what the head asked for" do
      html = render(<<~ERB)
        <%= lc_module_preload_tags %>
        <div data-controller="lc-dialog docs-search"><span data-controller='lc-menu'></span><template><i data-controller=lc-toast></i></template></div>
        <div data-controller="host-only another--nested"></div>
        <%= lc_controller_preload_tags %>
      ERB
      head, body = html.css("script").map { |script| preloaded(script) }

      assert_equal %w[controllers/lc_dialog_controller controllers/docs_search_controller controllers/lc_menu_controller controllers/lc_toast_controller], body.first(4)
      assert_includes body, "lostcoords/ui/helpers/floating_panel", "imported by the menu controller"
      assert_includes body, "minisearch", "imported by the docs search controller"
      assert_empty head & body, "nothing is asked for twice"
      assert_not_includes body, "controllers/lc_snap_sheet_controller"
    end

    test "a page with no controllers, or only those already preloaded, gets no body script" do
      assert_empty render("<%= lc_controller_preload_tags %>").css("script")
      assert_equal 1, render(%(<%= lc_module_preload_tags %><div data-controller="lc-scroll-keeper"></div><%= lc_controller_preload_tags %>)).css("script").size
    end

    test "the script adds a modulepreload link for each URL, with its own nonce" do
      script = render("<%= lc_module_preload_tags %>").at_css("script")

      assert_equal ModulePreload::SCRIPT, script.text
      assert_includes script.text, 'rel: "modulepreload"'
      assert_match %r{\A(/assets/\S+-\h{8}\.js ?)+\z}, script["data-modules"]
    end

    test "a host's pin of a kit module wins over the kit's, preload: and to: included" do
      map = Importmap::Map.new.draw(Engine.root.join("config/importmap.rb")).draw do
        pin "lostcoords/ui/helpers/drag", preload: true
        pin "controllers/lc_menu_controller", to: "my_menu.js"
      end
      resolver = Object.new.tap { |paths| def paths.path_to_asset(path) = path }

      assert_includes map.preloaded_module_packages(resolver: resolver).values.map(&:name), "lostcoords/ui/helpers/drag"
      assert_equal "my_menu.js", JSON.parse(map.to_json(resolver: resolver))["imports"]["controllers/lc_menu_controller"]
      assert_equal "lostcoords/ui/controllers/lc_dialog_controller.js", JSON.parse(map.to_json(resolver: resolver))["imports"]["controllers/lc_dialog_controller"]
    end

    private
      # The importmap names of the modules a script preloads.
      def preloaded(script)
        names = JSON.parse(Rails.application.importmap.to_json(resolver: view)).fetch("imports").invert
        script["data-modules"].split.map { |url| names.fetch(url) }
      end
  end

  # The docs app's layout, as a host's would use them: the head's script, then the page, then the
  # body's script with the controllers the page and the layout rendered.
  class ModulePreloadPageTest < ActionDispatch::IntegrationTest
    test "a page's layout preloads the controllers its view uses, after the stylesheets" do
      get "/components/tabs"
      head = css_select("head").first
      body_script = css_select("body > script[data-modules]").last

      assert_operator head.children.index(css_select("head link[rel=stylesheet]").last), :<, head.children.index(css_select("head script[data-modules]").first)
      assert_includes body_script["data-modules"], "/assets/lostcoords/ui/controllers/lc_tabs_controller-"
      assert_equal css_select("body > *").last, body_script
    end
  end
end
