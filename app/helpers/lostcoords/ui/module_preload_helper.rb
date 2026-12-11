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
  # nonce. On the first load the head's script reads the body's list once the parser has finished
  # (readystatechange to "interactive", before the deferred and module scripts run), when the
  # parser has just reached it, last in <body>. It observes nothing while the page parses: a
  # MutationObserver on the document checked every node the parser added, 30 ms of a phone's
  # script on a page of 60 emoji pickers. `import "lostcoords/ui"` adds each new page's lists
  # after Turbo renders it (helpers/module_preload), the head's among them: the head's script is
  # data-turbo-eval="false", so a visit to a page whose head list differs never runs it again
  # under the first response's policy.
  module ModulePreload
    extend Component
    component helpers: %i[lc_module_preload_tags lc_controller_preload_tags], attributes: %w[data-lc-preload-modules data-lc-preload-after data-lc-preload-controller]
    argument :entry_points, "The importmap names the page imports; \"application\" when none are given", only: :lc_module_preload_tags

    CONTROLLER_ATTRIBUTE = /\sdata-controller\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i
    LAZY_ATTRIBUTE = /\sdata-lc-lazy-controller\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i
    AFTER = { first_paint: "first-paint" }.freeze
    SCRIPT = <<~JS.squish.html_safe
      {
        const script = document.currentScript;
        const preload = (modules) => {
          for (const href of modules.split(" "))
            document.head.append(Object.assign(document.createElement("link"), { rel: "modulepreload", href, nonce: script.nonce }));
        };
        preload(script.dataset.lcPreloadModules);
        document.addEventListener("readystatechange", () => {
          for (const list of document.querySelectorAll("template[data-lc-preload-modules]:not([data-lc-preload-after])")) preload(list.dataset.lcPreloadModules);
        }, { once: true });
      }
    JS
  end

  module ModulePreloadHelper
    # In <head>, after the stylesheets and the importmap: the entry points and every module they
    # import, however deep. dynamic: true follows import("…") too, for modules the page will load
    # at once anyway.
    #
    # after: :first_paint asks for them once the page has painted, as a list rather than a script
    # (`import "lostcoords/ui"` adds it), for a heavy module a page loads after its first paint on
    # purpose, such as a map's library: lc_module_preload_tags "controllers/map_controller",
    # dynamic: true, after: :first_paint. It can go anywhere in the page, and leaves out what an
    # earlier preload helper of the page asked for.
    def lc_module_preload_tags(*entry_points, dynamic: false, after: nil)
      after = ModulePreload::AFTER.fetch(after) { raise ArgumentError, "after: takes :first_paint, not #{after.inspect}" } if after
      entry_points = [ "application" ] if entry_points.empty?
      urls = lc_unpreloaded_modules(lc_module_graph.walk(entry_points, dynamic: dynamic))
      return if urls.empty?

      if after
        tag.template(data: { lc_preload_modules: urls.join(" "), lc_preload_after: after })
      else
        tag.script(ModulePreload::SCRIPT, nonce: (content_security_policy_nonce if request), data: { lc_preload_modules: urls.join(" "), turbo_eval: false })
      end
    end

    # Last in <body>: the controllers the page's data-controller attributes name, which
    # lazyLoadControllersFrom(under, application) imports by a name it builds at runtime, the kit's
    # helpers whose markup the page has, which `import "lostcoords/ui"` imports once it sees that
    # markup (Features), and every module they import that lc_module_preload_tags has not already
    # asked for, as a list in a <template data-lc-preload-modules> (no script). It reads the page
    # rendered before it, so a controller rendered after it is not preloaded.
    #
    # A controller the page starts on first use (data-lc-lazy-controller: lc_search and
    # lc_emoji_picker with lazy: true) is left out of that list and gets a list of its own,
    # data-lc-preload-after="use", which `import "lostcoords/ui"` asks for, all at once, only as it
    # starts. A page that wants its code with the page renders it without lazy:.
    #
    # except: names identifiers to leave out, a controller the app loads later on purpose. An app
    # with its own loader passes resolve:, which takes an identifier and returns the URL that
    # loader imports, or nil for one it doesn't know; the importmap resolves what that module
    # imports.
    def lc_controller_preload_tags(under: "controllers", except: [], resolve: nil)
      html = [ view_flow.get(:layout), output_buffer ].join
      identifiers = lc_preload_identifiers(html, ModulePreload::CONTROLLER_ATTRIBUTE, except)
      on_use = lc_preload_identifiers(html, ModulePreload::LAZY_ATTRIBUTE, except) - identifiers
      walk = ->(found, *more) { lc_module_graph.walk(lc_controller_names(found, under, resolve) + more, urls: lc_controller_urls(found, resolve)) }
      urls = lc_unpreloaded_modules(walk.(identifiers, *Features.modules(html)))
      lists = on_use.filter_map do |identifier|
        used = walk.([ identifier ]).reject { |url| @lc_preloaded_modules.include?(url) }
        tag.template(data: { lc_preload_modules: used.join(" "), lc_preload_after: "use", lc_preload_controller: identifier }) if used.any?
      end
      safe_join([ *lists, (tag.template(data: { lc_preload_modules: urls.join(" ") }) if urls.any?) ].compact).presence
    end

    private
      def lc_preload_identifiers(html, attribute, except)
        identifiers = html.scan(attribute).flat_map { |values| values.compact.first.split }.uniq
        identifiers.grep(/\A[a-z0-9][\w-]*\z/i) - Array(except).map(&:to_s)
      end

      def lc_controller_names(identifiers, under, resolve)
        resolve ? [] : identifiers.map { |identifier| "#{under}/#{identifier.gsub('--', '/').tr('-', '_')}_controller" }
      end

      def lc_controller_urls(identifiers, resolve)
        resolve ? identifiers.filter_map { |identifier| resolve.call(identifier) } : []
      end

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
