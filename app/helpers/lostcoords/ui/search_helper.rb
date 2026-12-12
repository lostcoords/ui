module Lostcoords::Ui
  module Search
    extend Component
    component classes: %w[lc-search lc-search--anchored lc-search-bar lc-search-host lc-search-input lc-search-panel lc-search-stack lc-search-trigger lc-search-trigger--plain],
      slots: %w[search search-cancel search-empty search-form search-history search-history-clear search-history-header search-history-list search-panel search-recent search-results search-shortcut search-trigger],
      variables: %w[--lc-search-backdrop --lc-search-bar-bg --lc-search-bar-height --lc-search-panel-bg],
      attributes: %w[data-lc-lazy-controller data-lc-search-anchor data-lc-search-dismiss data-lc-search-open data-lc-search-keywords], controllers: %w[lc-search]
    event "lc-search:connect", "The lazily loaded search is ready", internal: true
    event "lc-search:query", "The query changed; cancel it to search yourself", detail: { query: "The text typed", results: "The results element" }, cancelable: true
    element :div
    option :label, "Names the dialog and the field", required: true
    option :src, "The URL the field requests as the user types, with the query in param:, answered with lc_search_group and lc_search_result"
    option :param, "The query's parameter", default: "q"
    option :placeholder, "The field's placeholder; label: by default"
    option :trigger_label, "The trigger's text, which names it", default: -> { Support.t("lostcoords.ui.search.trigger") }
    option :variant, "The trigger's look: default is an icon button on phones and a filled pill with its text from sm up; plain is its icon-less text at every width, with no fill, filling the box it is placed in, for a trigger inside a bar of your own", %i[default plain]
    option :empty, "The note for a query with no results; %{query} stands for the query", default: -> { Support.t("lostcoords.ui.search.empty") }
    option :shortcut, "The page-wide key that opens it: a letter or digit with a modifier, mod being ⌘ on Apple platforms and Ctrl elsewhere; nil drops it", default: "mod+k", allow_nil: true
    option :id, "The dialog's id, for a page with two searches", default: "lc-search"
    option :history, "Keeps the queries a person searched with on this device and offers them while the field is empty: true, or the localStorage key to keep them under (\"lc-search:<id>\" for true)", [ false, true, String ]
    option :history_limit, "How many recent queries history: keeps", [ Integer ], default: 5
    option :history_items, "What history: keeps: the queries searched with, which a press searches again, or the results opened (each one's link, title and detail), which a press opens again", %i[queries results]
    flag :anchored, "Opens as a dropdown from the trigger, or from the nearest element around it marked data-lc-search-anchor, instead of over the whole page: the field lands on that box, the results hang under it, and the page stays clear. Below sm it spans the screen at the box's top"
    removed :lazy, "drop it: search always starts its controller on first use", "0.24.0"
    # The names a shortcut's modifiers take in the hint a server renders.
    MODIFIERS = { "mod" => "Ctrl", "ctrl" => "Ctrl", "alt" => "Alt", "shift" => "Shift", "meta" => "Meta" }.freeze
    pattern "dialog-modal", "Dialog (modal)"
    key "ArrowDown", "From the field, moves to the first result, or the first recent query while the field is empty; then to the next"
    key "ArrowUp", "Moves to the previous result; from the first, back to the field"
    key "Enter", "In the field, opens the first result; on a result, opens it"
    key "Escape", "Closes search and puts focus back where it was"
    aria "aria-haspopup", "dialog, on the trigger, with aria-controls naming the dialog and aria-keyshortcuts naming shortcut:"
    aria "<dialog>", "Search, a modal dialog named by label:"
    aria "role=search", "The form around the field"
    aria "role=status", "Reads out how many results the query found"
  end

  module SearchGroup
    extend Component
    component slots: %w[search-group search-group-title]
    element :div
    argument :title, "The heading over its results"
  end

  module SearchResult
    extend Component
    component classes: %w[lc-search-result], slots: %w[search-result search-result-detail search-result-enter search-result-text search-result-title]
    element :a
    argument :title, "The result's main line"
    argument :url, "Where it goes"
    option :detail, "A line of detail under the title"
    option :icon, "A Heroicon in a badge before it"
    option :keywords, "Words the browser filter matches without showing them"
  end

  module SearchHelper
    # A search trigger that opens a full-screen search over the page. class: and the other attributes
    # go to its root, the box that sits in your layout and that the trigger fills; its text,
    # trigger_label:, names the trigger. label: names the dialog and the field. Its controller
    # starts on first use (data-lc-lazy-controller): the page fetches its code at the first press or
    # focus on the trigger, or at the shortcut, which works from the load. Results come from one of
    # three places:
    #
    # - src: the server renders them. As the user types, the field requests src with the query in
    #   param and shows the HTML it answers, built from lc_search_group and lc_search_result.
    # - The block: rows rendered there are filtered in the browser by their text and keywords.
    # - Your own code: handle lc-search:query, call preventDefault and fill event.detail.results.
    #
    # The block also renders what shows before anything is typed.
    #
    # Any element with data-lc-search-open="<id>" opens it too, as the trigger does (an anchored
    # search drops down from the trigger's box, a lazy one starts first), and focus goes back to that
    # element when it closes.
    def lc_search(**options, &block)
      Search.parse(options) => [ { label:, src:, param:, placeholder:, trigger_label:, empty:, shortcut:, id:, history:, history_limit:, history_items:, anchored:, variant: }, attributes ]
      { label: label, trigger_label: trigger_label, param: param, id: id, empty: empty }.each { |name, value| lc_label!(value, name) }
      raise ArgumentError, "history_limit: must be a positive number" unless history_limit.positive?
      lc_label!(history, :history) if history.is_a?(String)
      raise ArgumentError, "history_items: needs history:" if history_items != :queries && !history
      history = "lc-search:#{id}" if history == true
      placeholder ||= label
      lc_search_shortcut!(shortcut) if shortcut

      hint = tag.kbd(lc_search_shortcut_hint(shortcut), aria: { hidden: true }, data: { slot: "search-shortcut", lc_search_target: "hint" }) if shortcut
      glyph = lc_icon("magnifying-glass") unless variant == :plain
      trigger = tag.button(safe_join([ glyph, tag.span(trigger_label), hint ].compact), type: "button", class: lc_class("lc-search-trigger", (variant unless variant == :default)),
        aria: { haspopup: "dialog", controls: id }, data: { lc_search_target: "trigger", action: "lc-search#open", slot: "search-trigger" })
      root = { slot: "search", lc_lazy_controller: "lc-search", action: "turbo:before-cache@document->lc-search#reset", lc_search_src_value: src, lc_search_param_value: param, lc_search_shortcut_value: shortcut,
        lc_search_empty_value: empty, lc_search_error_value: lc_t("lostcoords.ui.search.error"),
        lc_search_one_value: lc_t("lostcoords.ui.search.results.one", count: "%{count}"), lc_search_other_value: lc_t("lostcoords.ui.search.results.other", count: "%{count}"),
        lc_search_history_value: (history if history), lc_search_history_limit_value: (history_limit if history),
        lc_search_history_items_value: (history_items if history && history_items != :queries), lc_search_anchored_value: (true if anchored) }
      history = (lc_search_history(id, history_items) if history)
      tag.div(trigger + lc_search_dialog(id, label, src, param, placeholder, (capture(&block) if block), history, anchored), **lc_attributes({ class: "lc-search-host", data: root }, attributes))
    end

    # A titled group of results.
    def lc_search_group(title, **options, &block)
      SearchGroup.parse(options) => [ _, attributes ]
      lc_label!(title, :title)
      tag.div(**lc_attributes({ role: "group", aria: { label: title }, data: { slot: "search-group" } }, attributes)) do
        safe_join([ tag.p(title, aria: { hidden: true }, data: { slot: "search-group-title" }), (capture(&block) if block) ])
      end
    end

    # One result: a link with an optional icon badge and a line of detail. A block replaces the title
    # and detail.
    def lc_search_result(title, url, **options, &block)
      SearchResult.parse(options) => [ { detail:, icon:, keywords: }, attributes ]
      lc_label!(url, :url)
      lc_label!(title, :title) unless block
      defaults = { class: "lc-search-result", data: { slot: "search-result", lc_search_target: "result", lc_search_keywords: keywords.presence } }
      tag.a(**lc_attributes(defaults, attributes, { href: url })) do
        body = block ? capture(&block) : tag.span(data: { slot: "search-result-text" }) do
          safe_join([ tag.span(title, data: { slot: "search-result-title" }), tag.span(detail, data: { slot: "search-result-detail" }) ])
        end
        safe_join([ (lc_icon_badge(icon: icon) if icon), body, lc_icon("arrow-turn-down-left", data: { slot: "search-result-enter" }) ].compact)
      end
    end

    private
      # The bar is a div, not a label: a label may hold only its own control, and this holds the
      # field and its clear button. A click on it focuses the field.
      def lc_search_dialog(id, label, src, param, placeholder, content, history = nil, anchored = false)
        field = tag.input(type: "search", name: param, class: "lc-search-input", placeholder: placeholder, autocomplete: "off", autocapitalize: "off", spellcheck: false, enterkeyhint: "search",
          aria: { label: label }, data: { lc_search_target: "input", action: "input->lc-search#input compositionend->lc-search#input" })
        clear = lc_icon_button(lc_t("lostcoords.ui.search.clear"), icon: "x-circle", size: :sm, shape: :round, hidden: true, data: { lc_search_target: "clear", action: "lc-search#clear" })
        bar = tag.div(safe_join([ lc_icon("magnifying-glass", data: { lc_search_target: "glyph" }), field, clear ]), class: "lc-search-bar #{lc_glass_classes}",
          data: { lc_search_target: "bar", action: "click->lc-search#focusInput" })
        cancel = lc_button(lc_t("lostcoords.ui.search.cancel"), variant: :ghost, size: :sm, data: { slot: "search-cancel", lc_search_target: "cancel", action: "lc-search#close" })
        panel = tag.div(class: "lc-search-panel #{lc_glass_classes(:panel)}", data: { lc_search_target: "panel", slot: "search-panel" }) do
          safe_join([ history, tag.div(content, data: { lc_search_target: "results", slot: "search-results" }), tag.p(hidden: true, data: { lc_search_target: "empty", slot: "search-empty" }) ].compact)
        end
        status = tag.p(class: "lc-sr-only", role: "status", aria: { atomic: true }, data: { lc_search_target: "status" })
        form = tag.form(bar + cancel, action: src, method: :get, role: "search", data: { slot: "search-form", action: "submit->lc-search#submit" })
        tag.dialog(tag.div(form + panel + status, class: "lc-search-stack", data: { lc_search_target: "stack", lc_search_dismiss: "" }), id: id, class: lc_class("lc-search", (:anchored if anchored)), aria: { label: label },
          data: { lc_search_target: "dialog", action: "close->lc-search#closed keydown->lc-search#navigate click->lc-search#dismiss focusin->lc-search#track" })
      end

      # The recent queries or results, which lc-search fills from the device while the field is
      # empty: a titled group with a button that forgets them, and a row to copy for each, in the
      # field's list. A query's row is a button that searches it again; a result's is its link.
      def lc_search_history(id, items = :queries)
        title_id = "#{id}-history-title"
        title = tag.p(lc_t(items == :results ? "lostcoords.ui.search.recent_results" : "lostcoords.ui.search.recent"), id: title_id, data: { slot: "search-group-title" })
        clear = lc_button(lc_t("lostcoords.ui.search.forget"), variant: :ghost, size: :sm,
          data: { slot: "search-history-clear", lc_search_target: "forget", action: "lc-search#forget" })
        text = items == :results ? safe_join([ tag.span(data: { slot: "search-result-title" }), tag.span(data: { slot: "search-result-detail" }) ]) : tag.span(data: { slot: "search-result-title" })
        content = safe_join([ lc_icon("clock"), tag.span(text, data: { slot: "search-result-text" }), lc_icon("arrow-turn-down-left", data: { slot: "search-result-enter" }) ])
        row = if items == :results
          tag.a(content, href: "#", class: "lc-search-result", data: { slot: "search-recent", lc_search_target: "recent" })
        else
          tag.button(content, type: "button", class: "lc-search-result", data: { slot: "search-recent", lc_search_target: "recent", action: "lc-search#recall" })
        end
        tag.div(hidden: true, role: "group", aria: { labelledby: title_id }, data: { slot: "search-history", lc_search_target: "history" }) do
          safe_join([ tag.div(title + clear, data: { slot: "search-history-header" }), tag.div(data: { slot: "search-history-list", lc_search_target: "historyList" }),
            tag.template(row, data: { lc_search_target: "historyRow" }) ])
        end
      end

      # "mod+k" as a server can spell it, "Ctrl K"; lc-search rewrites it for the reader's platform.
      def lc_search_shortcut_hint(shortcut)
        *modifiers, key = shortcut.downcase.split("+")
        [ *modifiers.map { |modifier| Search::MODIFIERS.fetch(modifier) }, key.upcase ].join(" ")
      end

      def lc_search_shortcut!(shortcut)
        *modifiers, key = shortcut.to_s.downcase.split("+")
        return if key.to_s.match?(/\A[a-z0-9]\z/) && modifiers.any? && modifiers.all? { |modifier| Search::MODIFIERS.key?(modifier) } && modifiers != %w[shift]

        raise ArgumentError, "Invalid shortcut: #{shortcut.inspect}. Expected a letter or digit with a modifier, such as \"mod+k\""
      end
  end
end
