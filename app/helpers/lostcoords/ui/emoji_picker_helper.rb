module Lostcoords::Ui
  module EmojiPickerHelper
    # An emoji as a form value. quick: are a few choices shown as they are, native radios that work
    # without JavaScript; a button after them opens every emoji in a picker panel, with search,
    # categories and skin tones, and shows the chosen one when it isn't a quick choice. label:
    # names the group and the panel. value: is the chosen emoji; with none, and no quick choices,
    # the field is blank until one is picked. recent: lists emoji used lately, and recent_scope:
    # remembers them in the browser under that name. auto_submit: true submits the form on a
    # choice. size: :lg widens the panel. In a form, `form.emoji_picker :icon, label: "Icon"` takes
    # the name and value from the model. The engine serves the catalog; catalog_url: points at your
    # own copy. id: is the picker's; its panel is "<id>-panel". It dispatches
    # lc-emoji-picker:change with { value }, and its controller's value can be read and set.
    def lc_emoji_picker(name:, label:, value: nil, quick: [], recent: [], recent_scope: nil, auto_submit: false, size: :md, catalog_url: nil, trigger_attributes: {}, panel_attributes: {}, **attributes)
      lc_label!(name, :name)
      lc_label!(label, :label)
      catalog = EmojiCatalog
      quick = Array(quick).uniq
      selected = value.presence || quick.first || ""
      custom = quick.exclude?(selected)
      attributes = lc_normalize_attributes(attributes)
      attributes[:id] ||= "#{name.to_s.parameterize(separator: '-').presence || 'emoji'}-picker"
      id = "#{attributes[:id]}-panel"
      catalog_url ||= catalog.path
      selected_name = selected.present? ? catalog.search_name_for(selected, locale: I18n.locale) : nil

      choices = quick.map do |emoji|
        radio = radio_button_tag(name, emoji, emoji == selected, id: nil, class: "lc-sr-only", aria: { label: catalog.search_name_for(emoji, locale: I18n.locale) }, data: { action: "change->lc-emoji-picker#choose" })
        tag.label(radio + tag.span(emoji, aria: { hidden: true }), class: "lc-emoji-picker-choice", data: { slot: "emoji-picker-choice" })
      end
      # The chosen emoji when it isn't a quick choice: one more radio of the set, never shown.
      other = radio_button_tag(name, (custom ? selected : ""), custom, id: nil, hidden: true, data: { lc_emoji_picker_target: "custom", action: "change->lc-emoji-picker#choose" })
      trigger = tag.button((custom && selected.present? ? selected : "＋"), **lc_attributes(
        { type: "button", class: "lc-emoji-picker-choice", aria: { label: [ label, (selected_name if custom) ].compact.join(": "), haspopup: "dialog", controls: id, pressed: (custom && selected.present?) },
          data: { slot: "emoji-picker-trigger", label: label, default_label: "＋", lc_emoji_picker_target: "trigger", action: "lc-emoji-picker#toggle" } }, trigger_attributes))
      data = { slot: "emoji-picker", controller: "lc-emoji-picker", lc_emoji_picker_auto_submit_value: auto_submit, lc_emoji_picker_catalog_url_value: catalog_url, lc_emoji_picker_recent_scope_value: recent_scope }
      tag.div(**lc_attributes({ class: "lc-emoji-picker", role: "group", aria: { label: label }, data: data }, attributes)) do
        safe_join([ *choices, other, trigger, lc_emoji_picker_panel(id, label, size, selected, selected_name, Array(recent).uniq, panel_attributes) ])
      end
    end

    private
      def lc_emoji_picker_panel(id, label, size, selected, selected_name, recent, panel_attributes)
        catalog = EmojiCatalog
        t = ->(key, **options) { lc_t("lostcoords.ui.emoji_picker.#{key}", **options) }
        wiring = { lc_emoji_picker_target: "panel", action: "click->lc-emoji-picker#select pointerover->lc-emoji-picker#preview focusin->lc-emoji-picker#preview" }
        lc_picker_panel(**lc_attributes({ data: wiring }, panel_attributes, { id: id, label: label, size: size })) do |panel|
          safe_join([
            panel.search do
              lc_input(type: :search, variant: :filled, icon: "magnifying-glass", autocomplete: "off", autocapitalize: "off", spellcheck: false, enterkeyhint: "search",
                placeholder: t.("search_placeholder"), aria: { label: t.("search_label") }, wrapper_attributes: { class: "lc-emoji-picker-search" },
                data: { lc_emoji_picker_target: "searchInput", action: "input->lc-emoji-picker#filter keydown->lc-emoji-picker#onSearchKeydown" }) +
                lc_menu(id: "#{id}-tones", label: t.("skin_tone"), trigger: tag.span("✋", data: { lc_emoji_picker_target: "toneGlyph" }), trigger_attributes: { class: "lc-emoji-picker-tones" },
                  data: { action: "lc-menu:choose->lc-emoji-picker#selectTone" }) do
                  safe_join(catalog::TONE_NAMES.each_with_index.map do |tone, index|
                    lc_menu_radio(t.("skin_tones.#{tone}"), checked: false, value: index, leading: "✋#{catalog::TONE_MODIFIERS[index]}", data: { lc_emoji_picker_target: "tone" })
                  end)
                end
            end,
            panel.tabs do
              lc_toggle_group(label: t.("categories_nav"), as: :nav, scroll: true, data: { lc_emoji_picker_target: "tabs" }) do
                tab = { lc_emoji_picker_target: "tab", action: "lc-emoji-picker#jumpTo" }
                safe_join([
                  lc_toggle_group_item("🕘", href: "#", hidden: recent.empty?, aria: { label: t.("recently_used") }, data: tab.merge(target_section: "recent")),
                  *catalog.localized_groups.map { |group| lc_toggle_group_item(group[:icon], href: "#", aria: { label: group[:name] }, data: tab.merge(target_section: group[:key])) }
                ])
              end
            end,
            panel.body(data: { lc_emoji_picker_target: "body", action: "keydown->lc-emoji-picker#navigateGrid focusin->lc-emoji-picker#trackGridFocus" }) do
              safe_join([
                tag.div(role: "listbox", aria: { label: label }, data: { slot: "emoji-picker-options" }) do
                  lc_emoji_picker_section("recent", t.("recently_used"), recent.size, hidden: recent.empty?, data: { lc_emoji_picker_target: "recent" }) do
                    safe_join(recent.map do |emoji|
                      name = catalog.search_name_for(emoji, locale: I18n.locale)
                      tag.button(emoji, type: "button", role: "option", title: name, aria: { selected: emoji == selected, label: name }, data: { emoji: emoji, search: emoji, search_name: name })
                    end)
                  end +
                    lc_emoji_picker_section(nil, t.("search_results"), 0, target: "results", hidden: true, data: { lc_emoji_picker_target: "results" })
                end,
                tag.div(lc_spinner(label: t.("loading")), hidden: true, data: { slot: "emoji-picker-loading", lc_emoji_picker_target: "loading" }),
                tag.p(safe_join([ t.("load_error"), " ", lc_button(t.("retry"), variant: :secondary, size: :sm, data: { action: "lc-emoji-picker#retry" }) ]), hidden: true, data: { slot: "emoji-picker-error", lc_emoji_picker_target: "error" }),
                tag.p(t.("no_results"), hidden: true, data: { slot: "emoji-picker-empty", lc_emoji_picker_target: "empty" }),
                tag.p(class: "lc-sr-only", role: "status", data: { lc_emoji_picker_target: "status", template: t.("results", count: "%{count}") })
              ])
            end,
            panel.footer(class: "lc-emoji-picker-preview") do
              tag.span(selected, data: { lc_emoji_picker_target: "previewEmoji" }) + tag.span(selected_name, data: { lc_emoji_picker_target: "previewName" })
            end
          ])
        end
      end

      # A titled run of options. The heading is for the eye: the group is named by aria-label.
      def lc_emoji_picker_section(key, title, count, target: nil, **attributes, &block)
        tag.section(**lc_attributes({ role: "group", aria: { label: title }, data: { slot: "emoji-picker-section", section: key } }, attributes)) do
          tag.header(tag.h3(title) + tag.span(count, data: { slot: "emoji-picker-count", lc_emoji_picker_target: ("#{target}Count" if target) }), aria: { hidden: true }) + tag.div(data: { slot: "emoji-picker-grid", lc_emoji_picker_target: ("#{target}Grid" if target) }, &block)
        end
      end
  end
end
