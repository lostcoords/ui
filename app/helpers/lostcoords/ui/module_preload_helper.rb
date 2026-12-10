module Lostcoords::Ui
  # Asks for every module a page loads in one round trip, read from the sources (ModuleGraph),
  # instead of each import one round trip after the module that names it. The importmap's preload:
  # flags are not read: they name modules, not pages.
  #
  # A small inline script adds the modulepreload links. Placed after the stylesheets it runs once
  # they have loaded, so the modules don't take bandwidth from the CSS the first paint waits for:
  # as <link> tags the browser's preload scanner fetched them at once and, on a throttled phone
  # connection, the docs painted about 650 ms later. On a Turbo visit the new page's script runs
  # too and adds what the new page needs.
  module ModulePreload
    extend Component
    component helpers: %i[lc_module_preload_tags lc_controller_preload_tags]
    argument :entry_points, "The importmap names the page imports; \"application\" when none are given", only: :lc_module_preload_tags

    CONTROLLER_ATTRIBUTE = /\sdata-controller\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i
    SCRIPT = <<~JS.squish.html_safe
      for (const href of document.currentScript.dataset.modules.split(" "))
        document.head.append(Object.assign(document.createElement("link"), { rel: "modulepreload", href, nonce: document.currentScript.nonce }))
    JS
  end

  module ModulePreloadHelper
    # In <head>, after the stylesheets and the importmap: the entry points and every module they
    # import, however deep. dynamic: true follows import("…") too, for modules the page will load
    # at once anyway.
    def lc_module_preload_tags(*entry_points, dynamic: false)
      entry_points = [ "application" ] if entry_points.empty?
      lc_module_preload_script(lc_module_graph.walk(entry_points, dynamic: dynamic))
    end

    # Last in <body>: the controllers the page's data-controller attributes name, which
    # lazyLoadControllersFrom(under, application) imports by a name it builds at runtime, and every
    # module they import that lc_module_preload_tags has not already asked for. It reads the page
    # rendered before it, so a controller rendered after it is not preloaded.
    def lc_controller_preload_tags(under: "controllers")
      html = [ view_flow.get(:layout), output_buffer ].join
      identifiers = html.scan(ModulePreload::CONTROLLER_ATTRIBUTE).flat_map { |values| values.compact.first.split }.uniq
      names = identifiers.grep(/\A[a-z0-9][\w-]*\z/i).map { |identifier| "#{under}/#{identifier.gsub('--', '/').tr('-', '_')}_controller" }
      lc_module_preload_script(lc_module_graph.walk(names))
    end

    private
      # Its own cache key: importmap keeps the first JSON a key resolves for the whole process.
      def lc_module_graph
        @lc_module_graph ||= begin
          urls = JSON.parse(Rails.application.importmap.to_json(resolver: self, cache_key: :lostcoords_ui_module_preload)).fetch("imports")
          ModuleGraph.new(urls) { |url| ModuleGraph.asset_imports(url) }
        end
      end

      # Each module once per page, whichever helper reaches it first.
      def lc_module_preload_script(urls)
        @lc_preloaded_modules ||= Set.new
        urls = urls.select { |url| @lc_preloaded_modules.add?(url) }
        return if urls.empty?

        tag.script(ModulePreload::SCRIPT, nonce: (content_security_policy_nonce if request), data: { modules: urls.join(" ") })
      end
  end
end
