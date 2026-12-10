module Lostcoords::Ui
  # Asks for every module a page loads in one round trip, read from the sources (ModuleGraph),
  # instead of each import one round trip after the module that names it. The importmap's preload:
  # flags are not read: they name modules, not pages.
  #
  # A small inline script in <head> adds the modulepreload links. Placed after the stylesheets it
  # runs once they have loaded, so the modules don't take bandwidth from the CSS the first paint
  # waits for: as <link> tags the browser's preload scanner fetched them at once and, on a
  # throttled phone connection, the docs painted about 650 ms later. The body's list is data, a
  # <template data-lc-preload-modules>, never a script: Turbo runs a new page's body scripts again
  # on every visit, Back and refresh with the new response's nonce, while the document keeps the
  # first response's policy, so a script there broke every visit in an app with a per-request
  # nonce. The head's script adds the body's list as the parser reaches it on the first load, and
  # `import "lostcoords/ui"` adds each new page's after Turbo renders it (helpers/module_preload).
  module ModulePreload
    extend Component
    component helpers: %i[lc_module_preload_tags lc_controller_preload_tags], attributes: %w[data-lc-preload-modules]
    argument :entry_points, "The importmap names the page imports; \"application\" when none are given", only: :lc_module_preload_tags

    CONTROLLER_ATTRIBUTE = /\sdata-controller\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i
    SCRIPT = <<~JS.squish.html_safe
      {
        const script = document.currentScript;
        const preload = (modules) => {
          for (const href of modules.split(" "))
            document.head.append(Object.assign(document.createElement("link"), { rel: "modulepreload", href, nonce: script.nonce }));
        };
        preload(script.dataset.modules);
        const lists = new MutationObserver((records) => {
          for (const { addedNodes } of records)
            for (const node of addedNodes) if (node.dataset?.lcPreloadModules) preload(node.dataset.lcPreloadModules);
        });
        lists.observe(document, { childList: true, subtree: true });
        addEventListener("DOMContentLoaded", () => lists.disconnect(), { once: true });
      }
    JS
  end

  module ModulePreloadHelper
    # In <head>, after the stylesheets and the importmap: the entry points and every module they
    # import, however deep. dynamic: true follows import("…") too, for modules the page will load
    # at once anyway.
    def lc_module_preload_tags(*entry_points, dynamic: false)
      entry_points = [ "application" ] if entry_points.empty?
      urls = lc_unpreloaded_modules(lc_module_graph.walk(entry_points, dynamic: dynamic))
      tag.script(ModulePreload::SCRIPT, nonce: (content_security_policy_nonce if request), data: { modules: urls.join(" ") }) if urls.any?
    end

    # Last in <body>: the controllers the page's data-controller attributes name, which
    # lazyLoadControllersFrom(under, application) imports by a name it builds at runtime, the kit's
    # helpers whose markup the page has, which `import "lostcoords/ui"` imports once it sees that
    # markup (Features), and every module they import that lc_module_preload_tags has not already
    # asked for, as a list in a <template data-lc-preload-modules> (no script). It reads the page
    # rendered before it, so a controller rendered after it is not preloaded.
    def lc_controller_preload_tags(under: "controllers")
      html = [ view_flow.get(:layout), output_buffer ].join
      identifiers = html.scan(ModulePreload::CONTROLLER_ATTRIBUTE).flat_map { |values| values.compact.first.split }.uniq
      names = identifiers.grep(/\A[a-z0-9][\w-]*\z/i).map { |identifier| "#{under}/#{identifier.gsub('--', '/').tr('-', '_')}_controller" }
      urls = lc_unpreloaded_modules(lc_module_graph.walk(names + Features.modules(html)))
      tag.template(data: { lc_preload_modules: urls.join(" ") }) if urls.any?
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
      def lc_unpreloaded_modules(urls)
        @lc_preloaded_modules ||= Set.new
        urls.select { |url| @lc_preloaded_modules.add?(url) }
      end
  end
end
