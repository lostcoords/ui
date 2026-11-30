module ShowcaseHelper
  # The header's brand mark, inlined so it follows the browser's color scheme. Raster copies in public/ serve
  # favicon services that skip SVG.
  FAVICON = <<~SVG.squish.freeze
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none">
    <style>path{stroke:#111}@media (prefers-color-scheme:dark){path{stroke:#fff}}</style>
    <path d="M7 3v18h18M3 7h18v18M14 9v10M9 14h10" stroke-width="2"/></svg>
  SVG

  def showcase_favicon_tag
    safe_join([
      tag.link(rel: "icon", href: "/favicon.ico", sizes: "32x32"),
      tag.link(rel: "icon", type: "image/svg+xml", href: "data:image/svg+xml,#{ERB::Util.url_encode(FAVICON)}"),
      tag.link(rel: "apple-touch-icon", href: "/apple-touch-icon.png")
    ], "\n    ")
  end

  def showcase_components(section)
    components = KitComponents.all.index_by(&:name)
    section.components.map { |name| components.fetch(name) }
  end

  # Helpers the section's examples call that another page documents, with a link to that page's entry.
  def showcase_related(section)
    section.related.filter_map do |name|
      owner = Showcase.owner(name)
      [ name, component_path(owner.id, anchor: name) ] if owner
    end
  end

  def showcase_title(example, _index) = example.title

  def showcase_source(example, id:)
    example.source.gsub("EXAMPLE_ID", id)
  end

  def highlight_source(source, language: :erb)
    safe_join(SourceCode.tokens(source, language: language).map do |type, text|
      type ? tag.span(text, class: SourceCode::STYLES.fetch(type), data: { syntax: type }) : text
    end)
  end

  def showcase_parameters(signature)
    node = Prism.parse("def #{signature}; end").value.statements.body.first.parameters
    return [] unless node

    (node.requireds + node.optionals + node.posts + node.keywords + [ node.rest, node.keyword_rest, node.block ].compact).map do |parameter|
      default = case parameter
      when Prism::KeywordRestParameterNode then "{}"
      when Prism::BlockParameterNode then "Captured block"
      else parameter.respond_to?(:value) ? parameter.value.slice : "Required"
      end
      [ parameter.name, default ]
    end
  end

  def showcase_choices(name, signature, parameter)
    ui = Lostcoords::Ui
    choices = {
      lc_button: { variant: ui::Button::VARIANTS, size: ui::Button::SIZES },
      lc_button_link_to: { variant: ui::Button::VARIANTS, size: ui::Button::SIZES },
      lc_copy_button: { variant: ui::Button::VARIANTS, size: ui::Button::SIZES },
      lc_button_to: { variant: ui::Button::VARIANTS, size: ui::Button::SIZES },
      lc_icon_button: { shape: ui::IconButton::SHAPES, size: ui::Button::SIZES, icon_size: ui::Button::SIZES, variant: ui::Button::VARIANTS },
      lc_badge: { tone: ui::Badge::TONES, shape: ui::Badge::SHAPES },
      lc_avatar: { size: ui::Avatar::SIZES },
      lc_icon_badge: { size: ui::IconBadge::SIZES, shape: ui::IconBadge::SHAPES, tone: ui::Badge::TONES },
      lc_toggle: { size: ui::Button::SIZES },
      lc_select_trigger: { variant: ui::SelectTrigger::VARIANTS, size: ui::Button::SIZES, popup: ui::SelectTrigger::POPUPS },
      lc_checkbox: { shape: ui::Choice::CHECKBOX_SHAPES },
      lc_input: { size: ui::Button::SIZES, type: ui::Input::TYPES, variant: ui::Input::VARIANTS },
      lc_select: { size: ui::Button::SIZES },
      lc_card: { padding: ui::Card::PADDINGS, tone: ui::Card::TONES },
      lc_dialog: { kind: ui::Dialog::KINDS, size: ui::Dialog::SIZES, trigger_variant: ui::Button::VARIANTS, trigger_size: ui::Button::SIZES }, lc_sheet: { size: ui::Dialog::SIZES },
      lc_alert: { tone: ui::Alert::TONES },
      lc_toast: { tone: ui::Alert::TONES },
      lc_spinner: { size: ui::Spinner::SIZES },
      lc_menu: { align: ui::Panel::ALIGNS, side: ui::Panel::SIDES, trigger_variant: ui::Button::VARIANTS, trigger_size: ui::Button::SIZES },
      lc_popover: { align: ui::Panel::ALIGNS, side: ui::Panel::SIDES, trigger_variant: ui::Button::VARIANTS, trigger_size: ui::Button::SIZES },
      lc_menu_option: { tone: ui::Menu::TONES }, lc_menu_radio: { tone: ui::Menu::TONES }, lc_menu_checkbox: { tone: ui::Menu::TONES },
      lc_split: { aside: ui::Layout::SPLIT_ASIDES },
      lc_columns: { count: ui::Layout::COLUMN_COUNTS }
    }.dig(name, parameter)
    return choices.map { |key| ":#{key}" }.join(" · ") if choices
    return ":start · :end" if parameter == :icon_position
    return "Heroicon name; spacing is handled automatically" if parameter == :icon
    return "Native HTML attributes; class:, data: and aria: merge with defaults" if %i[attrs attributes].include?(parameter)
    return "Captured Rails ERB content" if showcase_parameters(signature).to_h[parameter] == "Captured block"
    return "fit · medium large · large" if parameter == :detents
    return "Your own copy of the catalog; the engine serves one by default" if parameter == :catalog_url
    return "Accessible name, visible where applicable" if parameter == :label
    return "true · false" if %w[true false].include?(showcase_parameters(signature).to_h[parameter])

    "—"
  end
end
