require_relative "picker_panel_helper"

module Lostcoords::Ui
  module EmojiPicker
    extend Component
  end

  module EmojiPickerHelper
    # An emoji as a form value: the quick choices, then a button that opens every emoji in a picker
    # panel, with search, categories and skin tones, which shows the chosen one when it isn't a
    # quick choice. In a form, `form.emoji_picker :icon, label: "Icon"` takes the name and value
    # from the model. Without quick choices the trigger is the field itself, so it is never pressed
    # and looks like any other field. id: is the picker's; its panel is "<id>-panel". It dispatches
    # lc-emoji-picker:change with { value }. Its controller starts on first use
    # (data-lc-lazy-controller): the page fetches its code, and the catalog, at the first press,
    # focus or change inside it, so a page of pickers costs none until one is used.
    def lc_emoji_picker(**options)
      EmojiPicker.parse(options) => [ { name:, label:, value:, quick:, recent:, recent_scope:, auto_submit:, size:, catalog_url:, trigger_attributes:, panel_attributes: }, attributes ]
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
        radio = radio_button_tag(name, emoji, emoji == selected, id: nil, class: "lc-sr-only", aria: { label: catalog.search_name_for(emoji, locale: I18n.locale) })
        tag.label(radio + tag.span(emoji, aria: { hidden: true }), class: "lc-emoji-picker-choice", data: { slot: "emoji-picker-choice" })
      end
      # WebKit skips the whole group when its checked radio is hidden.
      field = quick.any? ? { class: "lc-sr-only", aria: { label: (custom ? selected_name : label) } } : { hidden: true }
      other = radio_button_tag(name, (custom ? selected : ""), custom, id: nil, **field, data: { slot: "emoji-picker-custom" })
      trigger = tag.button((custom && selected.present? ? selected : "＋"), **lc_attributes(
        { type: "button", class: "lc-emoji-picker-choice", aria: { label: [ label, (selected_name if custom) ].compact.join(": "), haspopup: "dialog", controls: id, pressed: (custom && selected.present? if quick.any?) },
          data: { slot: "picker-panel-trigger", label: label, default_label: "＋" } }, trigger_attributes))
      data = { slot: "emoji-picker", lc_lazy_controller: "lc-emoji-picker", lc_emoji_picker_auto_submit: (true if auto_submit), lc_emoji_picker_catalog_url: catalog_url, lc_emoji_picker_recent_scope: recent_scope }
      tag.div(**lc_attributes({ class: "lc-emoji-picker", role: "group", aria: { label: label }, data: data }, attributes)) do
        safe_join([ *choices, other, trigger, lc_emoji_picker_panel(id, label, size, selected, selected_name, Array(recent).uniq, panel_attributes) ])
      end
    end

    private
      def lc_emoji_picker_panel(id, label, size, selected, selected_name, recent, panel_attributes)
        catalog = EmojiCatalog
        t = ->(key, **options) { lc_t("lostcoords.ui.emoji_picker.#{key}", **options) }
        # The picker hears its parts by their slots, so they carry no actions.
        lc_picker_panel(**lc_attributes(panel_attributes, { id: id, label: label, size: size })) do |panel|
          safe_join([
            panel.search do
              lc_input(type: :search, variant: :filled, icon: "magnifying-glass", autocomplete: "off", autocapitalize: "off", spellcheck: false, enterkeyhint: "search",
                placeholder: t.("search_placeholder"), aria: { label: t.("search_label") }, class: "lc-emoji-picker-search",
                input_attributes: { data: { slot: "picker-panel-search-input" } }) +
                lc_menu(id: "#{id}-tones", label: t.("skin_tone"), trigger: tag.span("✋", data: { slot: "emoji-picker-tone-glyph" }), trigger_attributes: { class: "lc-emoji-picker-tones" }) do
                  safe_join(catalog::TONE_NAMES.each_with_index.map do |tone, index|
                    lc_menu_radio(t.("skin_tones.#{tone}"), checked: index.zero?, value: index, leading: "✋#{catalog::TONE_MODIFIERS[index]}")
                  end)
                end
            end,
            panel.tabs do
              lc_toggle_group(label: t.("categories_nav"), as: :nav, scroll: true) do
                safe_join([
                  lc_toggle_group_item("🕘", href: "#", hidden: recent.empty?, aria: { label: t.("recently_used") }, data: { target_section: "recent" }),
                  *catalog.localized_groups.map { |group| lc_toggle_group_item(group[:icon], href: "#", aria: { label: group[:name] }, data: { target_section: group[:key] }) }
                ])
              end
            end,
            panel.body do
              safe_join([
                tag.div(role: "listbox", aria: { label: label }, data: { slot: "emoji-picker-options" }) do
                  lc_emoji_picker_section("recent", t.("recently_used"), recent.size, hidden: recent.empty?) do
                    safe_join(recent.map do |emoji|
                      name = catalog.search_name_for(emoji, locale: I18n.locale)
                      tag.button(emoji, type: "button", role: "option", tabindex: -1, title: name, aria: { selected: emoji == selected, label: name }, data: { emoji: emoji, search: emoji, search_name: name })
                    end)
                  end +
                    lc_emoji_picker_section(nil, t.("search_results"), 0, hidden: true)
                end,
                tag.div(lc_spinner(label: t.("loading")), hidden: true, data: { slot: "picker-panel-loading" }),
                tag.p(safe_join([ t.("load_error"), " ", lc_button(t.("retry"), variant: :secondary, size: :sm) ]), hidden: true, data: { slot: "picker-panel-error" }),
                tag.p(t.("no_results"), hidden: true, data: { slot: "picker-panel-empty" }),
                tag.p(class: "lc-sr-only", role: "status", data: { slot: "picker-panel-status", template: t.("results", count: "%{count}") })
              ])
            end,
            panel.footer(class: "lc-emoji-picker-preview") do
              tag.span(selected, data: { slot: "emoji-picker-preview-emoji" }) + tag.span(selected_name, data: { slot: "emoji-picker-preview-name" })
            end
          ])
        end
      end

      # A titled run of options. The heading is for the eye: the group is named by aria-label.
      def lc_emoji_picker_section(key, title, count, **attributes, &block)
        tag.section(**lc_attributes({ role: "group", aria: { label: title }, data: { slot: "emoji-picker-section", section: key } }, attributes)) do
          tag.header(tag.h3(title) + tag.span(count, data: { slot: "emoji-picker-count" }), aria: { hidden: true }) + tag.div(data: { slot: "emoji-picker-grid" }, &block)
        end
      end
  end
end
