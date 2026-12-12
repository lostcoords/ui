require "test_helper"

module Lostcoords::Ui
  class EmojiPickerTest < HelperTest
    def picker(**options)
      fragment(view.lc_emoji_picker(name: "project[emoji]", label: "Icon", **options))
    end

    test "the picker is a labelled group whose quick choices are radios of the field's name" do
      html = picker(quick: %w[✨ 🍣], data: { controller: "autosave", action: "lc-emoji-picker:change->autosave#save" })
      root = html.at_css("div.lc-emoji-picker[role=group]")
      radios = root.css("> label.lc-emoji-picker-choice > input[type=radio]")

      assert_equal [ "Icon", "autosave", "lc-emoji-picker", "lc-emoji-picker:change->autosave#save" ], [ root["aria-label"], root["data-controller"], root["data-lc-lazy-controller"], root["data-action"] ]
      assert_equal "lazy: was removed in 0.24.0; the picker always starts its controller on first use; delete the option", assert_raises(ArgumentError) { picker(lazy: true) }.message
      assert_equal [ %w[project[emoji] ✨ sparkles], %w[project[emoji] 🍣 sushi] ], radios.map { |radio| [ radio["name"], radio["value"], radio["aria-label"] ] }
      assert_equal [ true, false ], radios.map { |radio| radio.key?("checked") }
      assert_nil radios.first["id"]
      custom = root.at_css("> input[type=radio][hidden][data-lc-emoji-picker-target=custom]")
      assert_equal [ "project[emoji]", "", false ], [ custom["name"], custom["value"], custom.key?("checked") ]
      assert_match %r{\A/lostcoords/ui/emoji/en/}, root["data-lc-emoji-picker-catalog-url-value"]
      assert_equal "/own", picker(catalog_url: "/own").at_css(".lc-emoji-picker")["data-lc-emoji-picker-catalog-url-value"]
    end

    test "the trigger is named by the label and the picked emoji, and opens the panel" do
      plain = picker(quick: %w[✨ 🍣]).at_css("button[data-slot=emoji-picker-trigger]")
      assert_equal [ "＋", "Icon", "false", "dialog", "project-emoji-picker-panel", nil ],
        [ plain.text, plain["aria-label"], plain["aria-pressed"], plain["aria-haspopup"], plain["aria-controls"], plain["data-action"] ]

      html = picker(quick: %w[✨ 🍣], value: "🐱", trigger_attributes: { class: "size-12" })
      picked = html.at_css("button[data-slot=emoji-picker-trigger]")
      assert_equal [ "🐱", "Icon: cat face", "true" ], [ picked.text, picked["aria-label"], picked["aria-pressed"] ]
      assert_equal %w[lc-emoji-picker-choice size-12], picked["class"].split
      assert_equal [ "🐱", true ], html.at_css("[data-lc-emoji-picker-target=custom]").then { |custom| [ custom["value"], custom.key?("checked") ] }
      assert_equal [ "", true ], picker.at_css("[data-lc-emoji-picker-target=custom]").then { |custom| [ custom["value"], custom.key?("checked") ] }

      alone = picker(value: "🐱").at_css("button[data-slot=emoji-picker-trigger]")
      assert_equal [ "🐱", "Icon: cat face", nil ], [ alone.text, alone["aria-label"], alone["aria-pressed"] ]
    end

    test "the panel is a picker panel with a search, a tone menu, category tabs and a listbox" do
      html = picker(quick: %w[✨], recent: %w[🐱 🐱 🍣], size: :lg, panel_attributes: { class: "host" })
      panel = html.at_css("#project-emoji-picker > dialog#project-emoji-picker-panel[data-slot=picker-panel]")

      assert_equal %w[lc-sheet lc-picker-panel lc-picker-panel--lg lc-glass lc-glass--picker host], panel["class"].split
      assert_equal [ "Icon", "panel", "lc-sheet" ], [ panel["aria-label"], panel["data-lc-emoji-picker-target"], panel["data-controller"] ]
      assert_equal %w[picker-panel-search picker-panel-tabs picker-panel-body picker-panel-footer], panel.css("> [data-slot^=picker-]").map { |part| part["data-slot"] }
      assert_equal "Search emoji", panel.at_css("[data-slot=picker-panel-search] input[type=search]")["aria-label"]
      assert_equal %w[Default Light Medium-light Medium Medium-dark Dark], panel.css("[role=menuitemradio]").map { |tone| tone.text.strip.delete_prefix("✋").sub(/\A\p{Emoji_Modifier}/, "").strip }
      tabs = panel.css("nav[aria-label='Emoji categories'] a")
      assert_equal 10, tabs.size
      assert_equal [ "Recently used", "recent" ], [ tabs.first["aria-label"], tabs.first["data-target-section"] ]
      recent = panel.at_css("[role=listbox][aria-label=Icon] > section[data-section=recent]")
      assert_equal [ [ "🐱", "cat face", "-1" ], [ "🍣", "sushi", "-1" ] ], recent.css("button[role=option]").map { |option| [ option["data-emoji"], option["aria-label"], option["tabindex"] ] }
      assert panel.at_css("section[data-lc-emoji-picker-target=results][hidden] [data-lc-emoji-picker-target=resultsGrid]")
      assert_equal "%{count} emoji found", panel.at_css("p[role=status]")["data-template"]
      assert panel.at_css("[data-slot=emoji-picker-loading][hidden] [role=status]")
      assert_equal "Try again", panel.at_css("[data-slot=emoji-picker-error][hidden] button").text.strip

      empty = picker
      assert empty.at_css("section[data-section=recent]").key?("hidden"), "an empty recent section still renders, for recents the browser remembers"
      assert empty.at_css("a[data-target-section=recent]").key?("hidden")
    end

    test "the skin-tone control is a button named Skin tone that opens the tone menu" do
      tones = picker.at_css("[data-slot=picker-panel-search] button[aria-haspopup=menu]")

      assert_equal [ "Skin tone", "button", "project-emoji-picker-panel-tones" ], [ tones["aria-label"], tones["type"], tones["aria-controls"] ]
      assert_equal %w[lc-icon-button lc-icon-button--ghost lc-icon-button--md lc-icon-button--quiet lc-emoji-picker-tones], tones["class"].split
      assert_equal "✋", tones.text
    end

    test "form.emoji_picker takes the name and the value from the model" do
      model = Struct.new(:icon).new("🍣")
      html = fragment(view.render(inline: "<%= lc_form_with model: model, scope: :project, url: '/' do |form| %><%= form.emoji_picker :icon, label: 'Icon', quick: %w[✨ 🍣] %><% end %>", locals: { model: model }))
      assert_equal "🍣", html.at_css("input[type=radio][name='project[icon]'][checked]")["value"]
      assert html.at_css("#project_icon_picker dialog#project_icon_picker-panel")

      blank = render("<%= lc_form_with url: '/' do |form| %><%= form.emoji_picker :icon, label: 'Icon' %><% end %>")
      assert_equal "", blank.at_css("input[type=radio][name=icon][checked]")["value"]
    end

    test "the 0.17 arguments say what replaced them, and unknown sizes raise" do
      assert_raises(ArgumentError) { view.lc_emoji_picker(label: "Icon") }
      assert_raises(ArgumentError) { picker(size: :xl) }
      assert_raises(ArgumentError) { picker(trigger_attributes: nil, panel_attributes: { surface: :glass }) }
    end
  end

  class EmojiCatalogTest < ActiveSupport::TestCase
    test "the catalog names its categories in the reader's language and finds kana by romaji" do
      assert_equal "表情と感情", I18n.with_locale(:ja) { EmojiCatalog.localized_groups.first.fetch(:name) }
      assert_equal "neko", EmojiCatalog.kana_to_romaji("ねこ")
      assert_includes EmojiCatalog.search_text_for("🐱"), "neko"
      assert EmojiCatalog.toneable?("👍")
      refute_equal EmojiCatalog.version(:en), EmojiCatalog.version(:ja)
    end
  end

  class EmojiCatalogRouteTest < ActionDispatch::IntegrationTest
    test "the engine serves the catalog for a locale at its version, cached for good" do
      get "/lostcoords/ui/emoji/ja/#{EmojiCatalog.version(:ja)}"

      assert_response :success
      assert_match(/immutable/, response.headers["Cache-Control"])
      assert_select "section[role=group][aria-label='表情と感情'] button[role=option][data-emoji][data-search-name]"
      # Out of the Tab order as they arrive, so the picker's one Tab stop is a single write.
      assert_select "button[role=option]:not([tabindex='-1'])", count: 0
      get "/lostcoords/ui/emoji/ja/old"
      assert_response :not_found
    end
  end
end
