require_relative "picker_panel_helper"

module Lostcoords::Ui
  module EmojiPicker
    extend Component
    component classes: %w[lc-emoji-picker lc-emoji-picker-choice lc-emoji-picker-preview lc-emoji-picker-search lc-emoji-picker-tones],
      slots: %w[emoji-picker emoji-picker-choice emoji-picker-count emoji-picker-empty emoji-picker-error emoji-picker-grid emoji-picker-loading emoji-picker-options emoji-picker-section emoji-picker-trigger],
      attributes: %w[data-lc-lazy-controller], variables: %w[--lc-emoji-cell], controllers: %w[lc-emoji-picker]
    event "lc-emoji-picker:change", "An emoji is chosen; its radio is checked already", detail: { value: "The emoji" }
    event "lc-emoji-picker:connect", "The lazily loaded picker is ready", internal: true
    element :div
    option :name, "The form field's name", required: true
    option :label, "Names the group and the panel", required: true
    option :value, "The chosen emoji; with none, and no quick choices, the field is blank until one is picked"
    option :quick, "A few choices shown as they are, native radios that work without JavaScript", default: []
    option :recent, "Emoji used lately", default: []
    option :recent_scope, "Remembers recent emoji in the browser under this name"
    flag :auto_submit, "Submits the form on a choice"
    option :size, "lg widens the panel", PickerPanel.values(:size)
    option :catalog_url, "Your own copy of the catalog; the engine serves one by default"
    option :trigger_attributes, "Attributes for the button that opens the panel", default: {}
    option :panel_attributes, "Attributes for the panel", default: {}
    removed :lazy, "the picker always starts its controller on first use; delete the option", "0.24.0"
    pattern "listbox"
    key "ArrowDown", "In the search field, moves to the first emoji; in the grid, to the emoji below"
    key %w[ArrowLeft ArrowRight], "Moves to the emoji before or after"
    key "ArrowUp", "Moves to the emoji above; from the top row, back to the search field"
    key %w[Home End], "Moves to the first or the last emoji"
    key "Enter", "In the search field, picks the first match; on an emoji, picks it"
    key "Escape", "Closes the panel and puts focus back on its trigger"
    aria "aria-haspopup", "dialog, on the trigger, with aria-controls naming the panel; beside quick choices, aria-pressed while the picked emoji is the value"
    aria "role=listbox", "Each section's grid, named by its section"
    aria "role=option", "Each emoji, named by its name, aria-selected on the one chosen; the grid is one Tab stop"
    aria "role=status", "Reads out how many emoji match the search"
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
      # The chosen emoji when it isn't a quick choice: one more radio of the set, never shown.
      other = radio_button_tag(name, (custom ? selected : ""), custom, id: nil, hidden: true, data: { lc_emoji_picker_target: "custom" })
      trigger = tag.button((custom && selected.present? ? selected : "＋"), **lc_attributes(
        { type: "button", class: "lc-emoji-picker-choice", aria: { label: [ label, (selected_name if custom) ].compact.join(": "), haspopup: "dialog", controls: id, pressed: (custom && selected.present? if quick.any?) },
          data: { slot: "emoji-picker-trigger", label: label, default_label: "＋", lc_emoji_picker_target: "trigger" } }, trigger_attributes))
      data = { slot: "emoji-picker", lc_lazy_controller: "lc-emoji-picker", lc_emoji_picker_auto_submit_value: auto_submit, lc_emoji_picker_catalog_url_value: catalog_url, lc_emoji_picker_recent_scope_value: recent_scope }
      tag.div(**lc_attributes({ class: "lc-emoji-picker", role: "group", aria: { label: label }, data: data }, attributes)) do
        safe_join([ *choices, other, trigger, lc_emoji_picker_panel(id, label, size, selected, selected_name, Array(recent).uniq, panel_attributes) ])
      end
    end

    private
      def lc_emoji_picker_panel(id, label, size, selected, selected_name, recent, panel_attributes)
        catalog = EmojiCatalog
        t = ->(key, **options) { lc_t("lostcoords.ui.emoji_picker.#{key}", **options) }
        # The picker hears its parts' events itself (lc_emoji_picker_controller heard()), so they carry no actions.
        lc_picker_panel(**lc_attributes({ data: { lc_emoji_picker_target: "panel" } }, panel_attributes, { id: id, label: label, size: size })) do |panel|
          safe_join([
            panel.search do
              lc_input(type: :search, variant: :filled, icon: "magnifying-glass", autocomplete: "off", autocapitalize: "off", spellcheck: false, enterkeyhint: "search",
                placeholder: t.("search_placeholder"), aria: { label: t.("search_label") }, class: "lc-emoji-picker-search",
                input_attributes: { data: { lc_emoji_picker_target: "searchInput" } }) +
                lc_menu(id: "#{id}-tones", label: t.("skin_tone"), trigger: tag.span("✋", data: { lc_emoji_picker_target: "toneGlyph" }), trigger_attributes: { class: "lc-emoji-picker-tones" }) do
                  safe_join(catalog::TONE_NAMES.each_with_index.map do |tone, index|
                    lc_menu_radio(t.("skin_tones.#{tone}"), checked: index.zero?, value: index, leading: "✋#{catalog::TONE_MODIFIERS[index]}", data: { lc_emoji_picker_target: "tone" })
                  end)
                end
            end,
            panel.tabs do
              lc_toggle_group(label: t.("categories_nav"), as: :nav, scroll: true, data: { lc_emoji_picker_target: "tabs" }) do
                tab = { lc_emoji_picker_target: "tab" }
                safe_join([
                  lc_toggle_group_item("🕘", href: "#", hidden: recent.empty?, aria: { label: t.("recently_used") }, data: tab.merge(target_section: "recent")),
                  *catalog.localized_groups.map { |group| lc_toggle_group_item(group[:icon], href: "#", aria: { label: group[:name] }, data: tab.merge(target_section: group[:key])) }
                ])
              end
            end,
            panel.body(data: { lc_emoji_picker_target: "body" }) do
              safe_join([
                tag.div(role: "listbox", aria: { label: label }, data: { slot: "emoji-picker-options" }) do
                  lc_emoji_picker_section("recent", t.("recently_used"), recent.size, hidden: recent.empty?, data: { lc_emoji_picker_target: "recent" }) do
                    safe_join(recent.map do |emoji|
                      name = catalog.search_name_for(emoji, locale: I18n.locale)
                      tag.button(emoji, type: "button", role: "option", tabindex: -1, title: name, aria: { selected: emoji == selected, label: name }, data: { emoji: emoji, search: emoji, search_name: name })
                    end)
                  end +
                    lc_emoji_picker_section(nil, t.("search_results"), 0, target: "results", hidden: true, data: { lc_emoji_picker_target: "results" })
                end,
                tag.div(lc_spinner(label: t.("loading")), hidden: true, data: { slot: "emoji-picker-loading", lc_emoji_picker_target: "loading" }),
                tag.p(safe_join([ t.("load_error"), " ", lc_button(t.("retry"), variant: :secondary, size: :sm) ]), hidden: true, data: { slot: "emoji-picker-error", lc_emoji_picker_target: "error" }),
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
