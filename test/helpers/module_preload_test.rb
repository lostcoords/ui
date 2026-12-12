require "test_helper"

module Lostcoords::Ui
  class ModulePreloadTest < HelperTest
    test "the head's script preloads application.js and every module it imports, however deep, and no lazy controller" do
      modules = preloaded(render("<%= lc_module_preload_tags %>").at_css("script"))

      assert_equal "application", modules.first
      assert_includes modules, "@hotwired/turbo-rails"
      assert_includes modules, "lostcoords/ui/helpers/copy", "imported by lostcoords/ui, which application.js imports"
      assert_includes modules, "lostcoords/ui/helpers/features", "imported by lostcoords/ui"
      assert_not_includes modules, "lostcoords/ui/helpers/tooltip", "loaded by lostcoords/ui once the page has a tooltip"
      assert_includes modules, "controllers/lc_scroll_keeper_controller", "registered up front by controllers/index.js"
      assert_not_includes modules, "controllers/lc_sheet_controller"
    end

    test "the body's list preloads the controllers the page names and their imports, less what the head asked for" do
      html = render(<<~ERB)
        <%= lc_module_preload_tags %>
        <div data-controller="lc-sheet docs-search"><span data-controller='lc-combobox'></span><template><i data-controller=lc-toast></i></template></div>
        <div data-controller="host-only another--nested"></div>
        <%= lc_controller_preload_tags %>
      ERB
      head = preloaded(html.at_css("script"))
      body = preloaded(html.at_css("template[data-lc-preload-modules]"))

      assert_equal %w[controllers/lc_sheet_controller controllers/docs_search_controller controllers/lc_combobox_controller controllers/lc_toast_controller], body.first(4)
      assert_includes body, "lostcoords/ui/helpers/listbox", "imported by the combobox controller"
      assert_includes body, "minisearch", "imported by the docs search controller"
      assert_empty head & body, "nothing is asked for twice"
      assert_not_includes body, "controllers/lc_snap_sheet_controller"
      assert_equal 1, html.css("script").size, "the body's list is data, not a script Turbo would run on each visit"
    end

    test "the body's list preloads the helpers whose markup the page has, with their imports" do
      html = render(<<~ERB)
        <%= lc_module_preload_tags %>
        <span class="lc-tooltip"><button>Save</button></span>
        <form action="/" data-action="input->search#filter" data-lc-validate></form>
        <pre>&lt;div data-lc-hotkey="k"&gt; .lc-tag-input</pre>
        <div data-lc-autosubmit></div>
        <%= lc_controller_preload_tags %>
      ERB
      body = preloaded(html.at_css("template[data-lc-preload-modules]"))

      assert_equal %w[lostcoords/ui/helpers/tooltip lostcoords/ui/helpers/validate], body.first(2)
      assert_includes body, "lostcoords/ui/helpers/place", "imported by the tooltip helper"
      assert_not_includes body, "lostcoords/ui/helpers/hotkeys", "named only in the page's text"
      assert_not_includes body, "lostcoords/ui/helpers/tag_input", "named only in the page's text"
      assert_not_includes body, "lostcoords/ui/helpers/autosubmit", "on a div, not a form"
    end

    test "a page with no controllers, or only those already preloaded, gets no body list" do
      assert_empty render("<%= lc_controller_preload_tags %>").css("template, script")
      assert_empty render(%(<%= lc_module_preload_tags %><div data-controller="lc-scroll-keeper"></div><%= lc_controller_preload_tags %>)).css("template")
    end

    test "the script adds a modulepreload link for each URL, with its own nonce" do
      script = render("<%= lc_module_preload_tags %>").at_css("script")

      assert_equal ModulePreload::SCRIPT, script.text
      assert_includes script.text, 'rel: "modulepreload"'
      assert_match %r{\A(/assets/\S+-\h{8}\.js ?)+\z}, script["data-lc-preload-modules"]
      assert_equal "false", script["data-turbo-eval"], "a visit to a page whose head list differs doesn't run it under the first response's policy"
      assert_not_includes script.text, "MutationObserver", "observing the document while it parses checks every node the parser adds"
    end

    test "after: :first_paint is a list for after the first paint, less what the head asked for" do
      html = render(<<~ERB)
        <%= lc_module_preload_tags %>
        <%= lc_module_preload_tags "controllers/lc_emoji_picker_controller", dynamic: true, after: :first_paint %>
      ERB
      list = html.at_css("template[data-lc-preload-modules]")

      assert_equal "first-paint", list["data-lc-preload-after"]
      assert_equal "controllers/lc_emoji_picker_controller", preloaded(list).first
      assert_empty preloaded(html.at_css("script")) & preloaded(list)
      assert_equal 1, html.css("script").size
      assert_raises(ArgumentError) { view.lc_module_preload_tags(after: :load) }
    end

    test "a controller the page starts on first use gets a list of its own, for when it starts" do
      html = render(<<~ERB)
        <%= lc_module_preload_tags %>
        <div data-controller="lc-combobox"></div>
        <div data-lc-lazy-controller="lc-search"></div><div data-lc-lazy-controller='lc-emoji-picker'></div>
        <%= lc_controller_preload_tags %>
      ERB
      body = preloaded(html.at_css("template[data-lc-preload-modules]:not([data-lc-preload-after])"))
      search = html.at_css("template[data-lc-preload-after=use][data-lc-preload-controller=lc-search]")
      picker = html.at_css("template[data-lc-preload-after=use][data-lc-preload-controller=lc-emoji-picker]")

      assert_includes body, "controllers/lc_combobox_controller"
      assert_includes body, "lostcoords/ui/helpers/lazy_controllers", "the helper that starts them is a feature of the page's markup"
      assert_not_includes body, "controllers/lc_search_controller"
      assert_not_includes body, "controllers/lc_emoji_picker_controller"
      assert_equal "controllers/lc_search_controller", preloaded(search).first
      assert_includes preloaded(search), "lostcoords/ui/helpers/recent_queries"
      assert_equal "controllers/lc_emoji_picker_controller", preloaded(picker).first
      assert_includes preloaded(picker), "lostcoords/ui/helpers/catalog_picker"
      assert_empty (preloaded(search) + preloaded(picker)) & (body + preloaded(html.at_css("script"))), "what the page preloads isn't asked for again"
    end

    test "a search and an emoji picker always wait for their first use" do
      html = render(<<~ERB)
        <%= lc_search label: "Search" %><%= lc_emoji_picker name: "icon", label: "Icon" %>
        <%= lc_controller_preload_tags %>
      ERB
      body = preloaded(html.at_css("template[data-lc-preload-modules]:not([data-lc-preload-after])"))

      assert_not_includes body, "controllers/lc_search_controller"
      assert_not_includes body, "controllers/lc_emoji_picker_controller"
      assert_equal %w[lc-search lc-emoji-picker], html.css("template[data-lc-preload-after=use]").map { it["data-lc-preload-controller"] }
    end

    test "except: leaves a controller out, and resolve: finds controllers through an app's own loader" do
      html = render(<<~ERB)
        <div data-controller="lc-sheet lc-combobox"></div>
        <%= lc_controller_preload_tags except: %w[lc-combobox] %>
      ERB
      body = preloaded(html.at_css("template"))
      assert_includes body, "controllers/lc_sheet_controller"
      assert_not_includes body, "controllers/lc_combobox_controller"
      assert_not_includes body, "lostcoords/ui/helpers/listbox", "only the combobox imports it"

      urls = JSON.parse(Rails.application.importmap.to_json(resolver: view)).fetch("imports")
      loader = { "combobox" => urls.fetch("controllers/lc_combobox_controller") }
      @view = nil
      html = fragment(view.render(inline: %(<div data-controller="combobox unknown"></div><%= lc_controller_preload_tags resolve: ->(identifier) { loader[identifier] } %>), locals: { loader: }))
      body = preloaded(html.at_css("template"))
      assert_equal "controllers/lc_combobox_controller", body.first
      assert_includes body, "lostcoords/ui/helpers/listbox", "the resolved module's imports, through the importmap"
    end

    test "a host's pin of a kit module wins over the kit's, preload: and to: included" do
      map = Importmap::Map.new.draw(Engine.root.join("config/importmap.rb")).draw do
        pin "lostcoords/ui/helpers/drag", preload: true
        pin "controllers/lc_combobox_controller", to: "my_combobox.js"
      end
      resolver = Object.new.tap { |paths| def paths.path_to_asset(path) = path }

      assert_includes map.preloaded_module_packages(resolver: resolver).values.map(&:name), "lostcoords/ui/helpers/drag"
      assert_equal "my_combobox.js", JSON.parse(map.to_json(resolver: resolver))["imports"]["controllers/lc_combobox_controller"]
      assert_equal "lostcoords/ui/controllers/lc_sheet_controller.js", JSON.parse(map.to_json(resolver: resolver))["imports"]["controllers/lc_sheet_controller"]
    end

    private
      # The importmap names of the modules a head script or a body list preloads.
      def preloaded(element)
        names = JSON.parse(Rails.application.importmap.to_json(resolver: view)).fetch("imports").invert
        (element["data-modules"] || element["data-lc-preload-modules"]).split.map { |url| names.fetch(url) }
      end
  end

  # The docs app's layout, as a host's would use them: the head's script, then the page, then the
  # body's script with the controllers the page and the layout rendered.
  class ModulePreloadPageTest < ActionDispatch::IntegrationTest
    test "a page's layout preloads the controllers its view uses, after the stylesheets" do
      get "/components/tabs"
      head = css_select("head").first
      body_list = css_select("body > template[data-lc-preload-modules]").last

      assert_operator head.children.index(css_select("head link[rel=stylesheet]").last), :<, head.children.index(css_select("head script[data-lc-preload-modules]").first)
      assert_includes body_list["data-lc-preload-modules"], "/assets/lostcoords/ui/controllers/lc_tabs_controller-"
      assert_equal css_select("body > *").last, body_list
      assert_empty css_select("body script"), "Turbo runs a body script again on each visit, with the new response's nonce"
    end
  end
end
