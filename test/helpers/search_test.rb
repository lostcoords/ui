require "test_helper"

module Lostcoords::Ui
  class SearchTest < HelperTest
    test "the trigger takes the attributes and opens a labelled full-screen dialog" do
      fragment = Nokogiri::HTML.fragment(view.lc_search(label: "Search <projects>", class: "w-96", data: { turbo: false }) { view.tag.p("Recent") })
      root = fragment.at_css("[data-slot=search]")
      trigger = fragment.at_css("[data-slot=search-trigger]")
      dialog = fragment.at_css("dialog")
      input = dialog.at_css("input[type=search]")

      assert_equal "lc-search", root["data-controller"]
      assert_equal "button", trigger["type"]
      assert_nil trigger["aria-label"], "the trigger is named by its text"
      assert_equal "Search…", trigger.at_css("span").text
      assert_equal "div", dialog.at_css("[data-lc-search-target=bar]").name
      assert_includes trigger["class"].split, "w-96"
      assert_equal "false", trigger["data-turbo"]
      assert_equal "dialog", trigger["aria-haspopup"]
      assert_equal dialog["id"], trigger["aria-controls"]
      assert_equal "mod+k", root["data-lc-search-shortcut-value"]
      assert_equal "Ctrl K", trigger.at_css("kbd[data-lc-search-target=hint]").text
      assert_equal "Search is unavailable. Try again.", root["data-lc-search-error-value"]
      assert_includes trigger["data-action"], "lc-search#open"
      assert_equal "Search <projects>", dialog["aria-label"]
      assert_equal "q", input["name"]
      assert_equal "Search <projects>", input["placeholder"]
      assert_equal "Recent", dialog.at_css("[data-slot=search-results] p").text
      assert_equal "status", dialog.at_css("[data-lc-search-target=status]")["role"]
      assert_equal [ "%{count} result", "%{count} results" ], [ root["data-lc-search-one-value"], root["data-lc-search-other-value"] ]
      assert_nil fragment.at_css("script, projects")
    end

    test "src makes the field a GET form that names the query parameter" do
      fragment = Nokogiri::HTML.fragment(view.lc_search(label: "Search", src: "/search", param: "query", id: "site-search", shortcut: nil))
      form = fragment.at_css("form[role=search]")

      assert_equal "/search", form["action"]
      assert_equal "get", form["method"]
      assert_equal "query", form.at_css("input")["name"]
      assert_equal "/search", fragment.at_css("[data-slot=search]")["data-lc-search-src-value"]
      assert_equal "site-search", fragment.at_css("dialog")["id"]
      assert_nil fragment.at_css("[data-slot=search]")["data-lc-search-shortcut-value"]
      assert_nil fragment.at_css("kbd")
      [ "k", "shift+k", "mod+enter", "hyper+k" ].each { |keys| assert_raises(ArgumentError) { view.lc_search(label: "Search", shortcut: keys) } }
    end

    test "groups and results render labelled sections of links" do
      html = view.lc_search_group("People", id: "people") do
        view.lc_search_result("Alex <Lee>", "/people/1", detail: "Designer", icon: "user", keywords: "alex@example.com")
      end
      group = fragment(html).at_css("section")
      result = group.at_css("a")

      assert_equal "People", group["aria-label"]
      assert_equal "people", group["id"]
      assert_equal "People", group.at_css("[data-slot=search-group-title]").text
      assert_equal "/people/1", result["href"]
      assert_equal "result", result["data-lc-search-target"]
      assert_equal "alex@example.com", result["data-lc-search-keywords"]
      assert_equal "Alex <Lee>", result.at_css("[data-slot=search-result-title]").text
      assert_equal "Designer", result.at_css("[data-slot=search-result-detail]").text
      assert result.at_css("[data-slot=icon-badge]")
    end

    test "a result block replaces the title and detail" do
      result = fragment(view.lc_search_result(nil, "/x") { view.tag.strong("Custom") }).at_css("a")

      assert_equal "Custom", result.at_css("strong").text
      assert_nil result.at_css("[data-slot=search-result-title], [data-lc-search-keywords], [data-slot=icon-badge]")
    end

    test "labels are required" do
      assert_raises(ArgumentError) { view.lc_search(label: "") }
      assert_raises(ArgumentError) { view.lc_search_group("") }
      assert_raises(ArgumentError) { view.lc_search_result("", "/x") }
      assert_raises(ArgumentError) { view.lc_search_result("Title", "") }
    end

    test "search carries its empty note, and the 0.17 options say what replaced them" do
      fragment = Nokogiri::HTML.fragment(view.lc_search(label: "Search", src: "/search", empty: "No results for %{query}", trigger_label: "Find"))
      assert_equal "No results for %{query}", fragment.at_css("[data-slot=search]")["data-lc-search-empty-value"]
      assert_equal "Find", fragment.at_css("[data-slot=search-trigger] span").text
      assert fragment.at_css("[data-slot=search-empty]").key?("hidden")
      assert_raises(ArgumentError) { view.lc_search(label: "Search", empty: "") }
      assert_match(/trigger_label:/, assert_raises(ArgumentError) { view.lc_search(label: "Search", trigger: "Find") }.message)
      assert_match(/prompt: was removed/, assert_raises(ArgumentError) { view.lc_search(label: "Search", prompt: "Type") }.message)
    end

    test "history: renders a hidden recent group ahead of the results, with its key and limit" do
      fragment = Nokogiri::HTML.fragment(view.lc_search(label: "Search", id: "people", history: true))
      root = fragment.at_css("[data-slot=search]")
      history = fragment.at_css("[data-slot=search-panel] > [data-slot=search-history]")

      assert_equal "lc-search:people", root["data-lc-search-history-value"]
      assert_equal "5", root["data-lc-search-history-limit-value"]
      assert history.key?("hidden")
      assert_equal "search-results", history.next_element["data-slot"]
      assert_equal "Recent searches", fragment.at_css("##{history['aria-labelledby']}").text
      assert_equal "lc-search#forget", history.at_css("[data-slot=search-history-clear]")["data-action"]
      row = Nokogiri::HTML.fragment(history.at_css("template[data-lc-search-target=historyRow]").inner_html).at_css("button")
      assert_equal "search-recent", row["data-slot"]
      assert_equal "lc-search#recall", row["data-action"]

      custom = Nokogiri::HTML.fragment(view.lc_search(label: "Search", history: "app:recent", history_limit: 8)).at_css("[data-slot=search]")
      assert_equal [ "app:recent", "8" ], [ custom["data-lc-search-history-value"], custom["data-lc-search-history-limit-value"] ]
    end

    test "without history: there is no recent group, and the limit must be positive" do
      fragment = Nokogiri::HTML.fragment(view.lc_search(label: "Search"))

      assert_nil fragment.at_css("[data-slot=search-history]")
      assert_nil fragment.at_css("[data-slot=search]")["data-lc-search-history-value"]
      assert_raises(ArgumentError) { view.lc_search(label: "Search", history: true, history_limit: 0) }
      assert_raises(ArgumentError) { view.lc_search(label: "Search", history: "") }
      assert_raises(ArgumentError) { view.lc_search(label: "Search", history: :yes) }
    end
  end
end
