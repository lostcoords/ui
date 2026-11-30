require "test_helper"

module Lostcoords::Ui
  class SupportTest < HelperTest
    test "a root class and its modifiers" do
      assert_equal "lc-button", view.send(:lc_class, "lc-button")
      assert_equal "lc-button lc-button--secondary lc-button--sm", view.send(:lc_class, "lc-button", :secondary, nil, [ :sm ])
      assert_equal "lc-nav-list lc-nav-list--bottom-end", view.send(:lc_class, "lc-nav-list", :bottom_end)
    end

    test "the caller's attributes win, and classes, token lists and styles add up" do
      defaults = { class: "lc-sheet", style: "--lc-sheet-width: 20rem", rel: "noopener", data: { controller: "lc-sheet", action: "click->lc-sheet#open", lc_sheet_detents_value: "fit" }, aria: { expanded: false, describedby: "hint" } }
      custom = { "class" => [ "p-4", { "font-bold" => true, "hidden" => false } ], "style" => "color: red;", "rel" => "nofollow",
        "data" => { "controller" => "analytics lc-sheet", "action" => "click->analytics#track click->lc-sheet#open" }, "aria" => { "label" => "Details", "describedby" => "error" } }
      merged = view.send(:lc_attributes, defaults, custom)

      assert_equal "lc-sheet p-4 font-bold", merged[:class]
      assert_equal "--lc-sheet-width: 20rem; color: red", merged[:style]
      assert_equal "noopener nofollow", merged[:rel]
      assert_equal "lc-sheet analytics", merged.dig(:data, :controller)
      assert_equal "click->lc-sheet#open click->analytics#track", merged.dig(:data, :action)
      assert_equal "fit", merged.dig(:data, :lc_sheet_detents_value)
      assert_equal false, merged.dig(:aria, :expanded)
      assert_equal "Details", merged.dig(:aria, :label)
      assert_equal "hint error", merged.dig(:aria, :describedby)
      assert_equal "lc-sheet", defaults[:class]
      assert_equal "analytics lc-sheet", custom.dig("data", "controller")
    end

    test "nil for a class, data, aria, style or rel adds nothing and removes nothing" do
      defaults = { class: "lc-menu-item", style: "--x: 1", rel: "noopener", href: "/a", data: { slot: "menu-item" }, aria: { hidden: true } }
      merged = view.send(:lc_attributes, defaults, { class: nil, style: nil, rel: nil, data: nil, aria: nil, href: nil })

      assert_equal defaults.except(:href), merged.except(:href)
      assert_nil merged[:href]
      assert_includes view.lc_menu_option("Account", href: "/account", class: (nil if true)), 'class="lc-menu-item"'
    end

    test "a caller cannot remove what the component requires" do
      merged = view.send(:lc_attributes, { type: "button" }, { type: "submit", data: { controller: nil } }, { data: { controller: "lc-menu" }, aria: { haspopup: "menu" } })

      assert_equal "submit", merged[:type]
      assert_equal "lc-menu", merged.dig(:data, :controller)
      assert_equal "menu", merged.dig(:aria, :haspopup)
    end

    test "flat and nested HTML attributes share one merge boundary" do
      defaults = { data: { controller: "lc-sheet", lc_sheet_detents_value: "fit" }, aria: { label: "Default" } }
      custom = { "data-controller" => "analytics", data: { "lc-sheet-detents-value" => "large" }, "aria-label" => "Custom" }
      merged = view.send(:lc_attributes, defaults, custom)
      html = view.tag.div(**merged)

      assert_equal "lc-sheet analytics", merged.dig(:data, :controller)
      assert_equal "large", merged.dig(:data, :lc_sheet_detents_value)
      assert_equal "Custom", fragment(html).at_css("div")["aria-label"]
      assert_equal 1, html.scan("aria-label=").size
      refute merged.key?(:"data-controller")
      refute merged.key?(:"aria-label")
    end

    test "an option 0.18.0 removed raises with its replacement" do
      error = assert_raises(ArgumentError) { view.send(:lc_attributes, {}, { ghost: true }) }
      assert_equal "ghost: was removed in 0.18.0; use variant: :dashed", error.message
      error = assert_raises(ArgumentError) { view.send(:lc_attributes, {}, { input: { class: "peer" } }) }
      assert_equal "input: takes no hash; a part's attributes are input_attributes:", error.message
      assert_equal({ data: { a: 1 }, aria: { b: 2 }, class: { "x" => true } }, view.send(:lc_attributes, {}, { data: { a: 1 }, aria: { b: 2 }, class: { "x" => true } }))
    end

    test "options and labels are checked where the helper is called" do
      assert_equal :sm, view.send(:lc_option!, :size, "sm", %i[sm md])
      assert_equal 2, view.send(:lc_option!, :count, 2, [ 2, 3 ])
      error = assert_raises(ArgumentError) { view.send(:lc_option!, :size, :xl, %i[sm md]) }
      assert_equal "Invalid size: :xl. Expected one of: :sm, :md", error.message
      assert_raises(ArgumentError) { view.send(:lc_label!, " ", :label) }
    end

    test "the kit's text falls back to English in a locale it does not ship" do
      available = I18n.available_locales
      I18n.available_locales = [ *available, :fr ]
      I18n.with_locale(:fr) { assert_equal "Loading…", view.send(:lc_t, "lostcoords.ui.spinner.label") }
      I18n.with_locale(:ja) { refute_equal "Loading…", view.send(:lc_t, "lostcoords.ui.spinner.label") }
    ensure
      I18n.available_locales = available
    end

    test "lc_tw merges a host's classes with the kit's tokens" do
      assert_equal "text-sm p-4", view.lc_tw("p-2 text-sm", "p-4")
      assert_equal "gap-related", view.lc_tw("gap-content", [ "gap-related", nil ])
      assert_equal "text-label", view.lc_tw("text-body text-label")
      assert_equal "z-sticky", view.lc_tw("z-raised z-10 z-sticky")
      assert_equal "lc-hairline-t lc-hairline-b", view.lc_tw("shadow-sm lc-hairline-t lc-hairline-b")
      assert_equal "shadow-sm", view.lc_tw("lc-hairline shadow-sm")
      assert_equal "lc-focus-ring-inset", view.lc_tw("outline-2 outline-offset-2 lc-focus-ring lc-focus-ring-inset")
    end

    test "the docs list rendering helpers and leave the plumbing out" do
      names = KitComponents.all.map(&:name)

      assert_includes names, :lc_button
      refute_includes names, :lc_attributes
      refute_includes names, :lc_tw
      assert_equal names.uniq, names
      assert KitComponents.all.all? { |component| File.file?(component.path) && component.signature.start_with?(component.name.to_s) }
    end
  end
end
