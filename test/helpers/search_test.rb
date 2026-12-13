require "test_helper"

module Lostcoords::Ui
  class SearchTest < HelperTest
    test "the root takes the attributes, and its trigger opens a labelled full-screen dialog" do
      fragment = Nokogiri::HTML.fragment(view.lc_search(label: "Search <projects>", class: "w-96", data: { turbo: false }) { view.tag.p("Recent") })
      root = fragment.at_css("[data-slot=search]")
      trigger = fragment.at_css("[data-slot=search-trigger]")
      dialog = fragment.at_css("dialog")
      input = dialog.at_css("input[type=search]")

      assert_equal [ nil, "lc-search" ], [ root["data-controller"], root["data-lc-lazy-controller"] ], "its controller starts on first use"
      assert_equal "button", trigger["type"]
      assert_nil trigger["aria-label"], "the trigger is named by its text"
      assert_equal "Search…", trigger.at_css("span").text
      assert_equal "div", dialog.at_css("[data-slot=search-bar]").name
      assert_equal %w[lc-search-host w-96], root["class"].split, "class: places the root, which the trigger fills"
      assert_equal "false", root["data-turbo"]
      assert_equal %w[lc-search-trigger], trigger["class"].split
      assert_nil trigger["data-turbo"]
      assert_equal "dialog", trigger["aria-haspopup"]
      assert_equal dialog["id"], trigger["aria-controls"]
      assert_equal "mod+k", root["data-lc-search-shortcut"]
      assert_equal "Ctrl K", trigger.at_css("kbd[data-slot=search-shortcut]").text
      assert_equal "Search is unavailable. Try again.", root["data-lc-search-error-text"]
      assert_nil trigger["data-action"], "the controller hears the trigger by its slot"
      assert_equal "Search <projects>", dialog["aria-label"]
      assert_equal "q", input["name"]
      assert_equal "Search <projects>", input["placeholder"]
      assert_equal "Recent", dialog.at_css("[data-slot=search-results] p").text
      assert_equal "status", dialog.at_css("[data-slot=search-status]")["role"]
      assert_equal [ "%{count} result", "%{count} results" ], [ root["data-lc-search-one"], root["data-lc-search-other"] ]
      assert_nil fragment.at_css("script, projects")
    end

    test "variant: :plain is the trigger's text alone, and lazy: is gone" do
      trigger = fragment(view.lc_search(label: "Search", trigger_label: "Area", variant: :plain, shortcut: nil)).at_css("[data-slot=search-trigger]")

      assert_equal %w[lc-search-trigger lc-search-trigger--plain], trigger["class"].split
      assert_nil trigger.at_css("svg")
      assert_equal "Area", trigger.text
      error = assert_raises(ArgumentError) { view.lc_search(label: "Search", lazy: true) }
      assert_match "search always starts its controller on first use", error.message
    end

    test "data-action given to it joins the root's own" do
      root = fragment(view.lc_search(label: "Search", data: { action: "click->app#remember" })).at_css("[data-slot=search]")

      assert_equal "click->app#remember", root["data-action"]
    end

    # history: false is the default, and a false in the panel's parts rendered the word "false"
    # above the results (0.22.0, seen in sagyocafe's map search).
    test "a result block replaces the title and detail" do
      result = fragment(view.lc_search_result(nil, "/x") { view.tag.strong("Custom") }).at_css("a")

      assert_equal "Custom", result.at_css("strong").text
      assert_nil result.at_css("[data-slot=search-result-title], [data-lc-search-keywords], [data-slot=icon-badge]")
    end

    test "without history: there is no recent group, and the limit must be positive" do
      fragment = Nokogiri::HTML.fragment(view.lc_search(label: "Search"))

      assert_nil fragment.at_css("[data-slot=search-history]")
      assert_nil fragment.at_css("[data-slot=search]")["data-lc-search-history"]
      assert_raises(ArgumentError) { view.lc_search(label: "Search", history: true, history_limit: 0) }
      assert_raises(ArgumentError) { view.lc_search(label: "Search", history: "") }
      assert_raises(ArgumentError) { view.lc_search(label: "Search", history: :yes) }
    end
  end
end
