module Lostcoords::Ui
  module ListGroup
    # :none drops a row's padding, for content that pads itself, such as an lc_list_item button.
    ROW_PADDINGS = %i[md none].freeze
    # :destructive is the row that deletes or leaves, such as "Delete account": destructive ink
    # and, when it is a link or button, a destructive hover.
    TONES = %i[default destructive].freeze
    CHOICE_TYPES = %i[radio checkbox].freeze
    # :plain drops the row's panel, for a field drawn inside another element, such as a
    # collapsible's summary (with as: :span).
    FIELD_VARIANTS = %i[surface plain].freeze
    FIELD_ELEMENTS = %i[div fieldset span].freeze
  end

  module ListGroupHelper
    # A titled group of list rows: the heading, then the block, then an optional footnote. The block
    # holds lc_list_group and anything that belongs with it, such as the form that wraps the rows.
    def lc_list_section(heading, footnote: nil, level: 2, **attributes, &block)
      lc_label!(heading, :heading)
      raise ArgumentError, "Invalid level: #{level.inspect}. Expected an integer from 1 to 6" unless level.is_a?(Integer) && (1..6).include?(level)

      heading_id = "#{attributes[:id]}-heading" if attributes[:id]
      tag.section(**lc_attributes({ class: "lc-list-section", aria: { labelledby: heading_id }, data: { slot: "list-section" } }, attributes)) do
        safe_join([
          content_tag("h#{level}", heading, id: heading_id, data: { slot: "list-heading" }),
          (capture(&block) if block),
          (tag.p(footnote, data: { slot: "list-footnote" }) if footnote.present?)
        ].compact)
      end
    end

    # Rows as in iOS settings: each row is its own card-coloured panel, a hairline apart, and the
    # group rounds its corners. It is a list: lc_list_row, lc_list_choice and lc_list_field wrap
    # themselves in an <li> inside it. Anything else in the block goes in lc_list_row(padding: :none)
    # { … }, which makes it one item and keeps rows nested in it from becoming items. A Turbo
    # Stream that appends a row from outside the group appends the <li> too. A set of lc_list_choice
    # rows that needs a name sits in an element with role="radiogroup" around the group.
    def lc_list_group(**attributes, &block)
      raise ArgumentError, "as: was removed in 0.18.0; a list group is always a list" if attributes.key?(:as)
      raise ArgumentError, "a list group is a list; put role: on an element around it, such as a radiogroup" if attributes.key?(:role)

      rows = lc_list_within(true) { capture(&block) if block }
      tag.ul(rows, **lc_attributes({ class: "lc-list-group", role: "list", data: { slot: "list-group" } }, attributes))
    end

    # With a title, the row lays out icon:, the title and subtitle, then the block as its trailing
    # content. Without one, the block is the whole row; padding: :none drops the row's padding.
    # href: makes the row a link. With a title, the title is the link and covers the row, so the
    # block can hold buttons and links of its own; without one the row itself is the <a>.
    # as: picks the row's element otherwise, such as :label around a switch, or :button for a row
    # that is one action. collapsible: true makes a titled row a disclosure: the row is its summary,
    # with a chevron that turns, and the block is what opens below it (open: starts it open).
    # tone: :destructive is the row that deletes or leaves.
    def lc_list_row(title = nil, subtitle: nil, icon: nil, href: nil, padding: :md, tone: :default, collapsible: false, open: false, as: :div, **attributes, &block)
      padding = lc_option!(:padding, padding, ListGroup::ROW_PADDINGS)
      tone = lc_option!(:tone, tone, ListGroup::TONES)
      raise ArgumentError, "collapsible: is a titled row's disclosure; give it a title, and no href: or as:" if collapsible && (title.blank? || href || as != :div)
      raise ArgumentError, "open: is for a collapsible row" if open && !collapsible
      return lc_list_disclosure(title, subtitle:, icon:, tone:, open:, attributes:, &block) if collapsible
      return lc_list_li(attributes) { |row| lc_list_item(title, subtitle: subtitle, icon: icon, link: href, tone: tone, as: as, **lc_attributes({ class: "lc-list-row", data: { slot: "list-row" } }, row), &block) } if title.present?
      raise ArgumentError, "a row with no title is the link itself; drop as:" if href && as != :div

      classes = lc_class("lc-list-row", (:"padding-none" if padding == :none), (tone unless tone == :default))
      lc_list_li(attributes) do |row|
        content_tag((href ? :a : as), (lc_list_within(false) { capture(&block) } if block), **lc_attributes({ href: href, class: classes, data: { slot: "list-row" } }, row))
      end
    end

    # A row that is one choice: a label around a hidden radio (or checkbox, with type: :checkbox)
    # named name: with value:. The row shows title, subtitle: and icon:, or the block, then a check
    # while it is chosen. input_attributes: go to the input; disabled: disables it.
    def lc_list_choice(title = nil, name:, value:, checked: false, type: :radio, subtitle: nil, icon: nil, input_attributes: {}, **attributes, &block)
      type = lc_option!(:type, type, ListGroup::CHOICE_TYPES)
      lc_label!(name, :name)
      raise ArgumentError, "a list choice needs value:" if value.nil?
      raise ArgumentError, "a list choice takes a title or a block, not both" if title.present? && block
      raise ArgumentError, "a list choice needs a title or a block" unless title.present? || block

      lc_list_li(attributes) do |row|
        input = { type: type, name: name, value: value, checked: checked, disabled: row.delete(:disabled), class: "lc-sr-only" }
        content = block ? lc_list_within(false) { capture(&block) } : lc_list_item_content(title, subtitle, icon)
        tag.label(**lc_attributes({ class: "lc-list-row lc-list-choice", data: { slot: "list-row" } }, row)) do
          safe_join([ tag.input(**lc_attributes(input, input_attributes)), content, lc_icon("check", variant: :mini, data: { slot: "list-check" }) ])
        end
      end
    end

    # A form row: a label column, then the block as the control. In a narrow row the label folds to
    # icon: alone and stays the accessible name. id: makes the label a <label> for that control;
    # as: :fieldset names a group of controls with a legend. The row fills and shows the focus ring
    # while a :plain input inside it has focus.
    def lc_list_field(label, icon: nil, id: nil, variant: :surface, as: :div, **attributes, &block)
      lc_label!(label, :label)
      variant = lc_option!(:variant, variant, ListGroup::FIELD_VARIANTS)
      as = lc_option!(:as, as, ListGroup::FIELD_ELEMENTS)
      raise ArgumentError, "id: labels one control; a fieldset is named by its legend" if id && as == :fieldset

      inline = as == :span ? :span : :div
      glyph = (icon.is_a?(ActiveSupport::SafeBuffer) ? icon : lc_icon(icon)) if icon.present?
      text = safe_join([ glyph, tag.span(label, data: { slot: "list-field-text" }) ].compact)
      label_tag = id ? tag.label(text, for: id, data: { slot: "list-field-label" }) : tag.span(text, aria: { hidden: (true if as == :fieldset) }, data: { slot: "list-field-label" })
      lc_list_li(attributes) do |row|
        grid = content_tag(inline, safe_join([ label_tag, (lc_list_within(false) { capture(&block) } if block) ].compact), data: { slot: "list-field-grid" })
        legend = tag.legend(label, class: "lc-sr-only") if as == :fieldset
        classes = [ ("lc-list-row" if variant == :surface), "lc-list-field" ]
        content_tag(as, safe_join([ legend, grid ].compact), **lc_attributes({ class: classes, data: { slot: "list-field" } }, row))
      end
    end

    # The row layout without the row's surface, for an element inside a free-form row: a summary, a
    # button that opens an editor. icon: takes an icon name or your own markup, such as a logo.
    # link: links the title to that URL and stretches the link over the row it sits in.
    # tone: :destructive is the item that deletes or leaves; as: :button makes it one action
    # filling its row.
    def lc_list_item(title, subtitle: nil, icon: nil, link: nil, tone: :default, as: :div, **attributes, &block)
      lc_label!(title, :title)
      tone = lc_option!(:tone, tone, ListGroup::TONES)
      title = link_to(title, link, class: "lc-link lc-link--stretch", data: { slot: "list-link" }) if link
      defaults = { class: lc_class("lc-list-item", (tone unless tone == :default)), type: ("button" if as.to_s == "button"), data: { slot: "list-item" } }
      content_tag(as, **lc_attributes(defaults, attributes)) do
        safe_join([ lc_list_item_content(title, subtitle, icon), (lc_list_within(false) { capture(&block) } if block) ].compact)
      end
    end

    private
      # A row that opens: a <details> on the row's surface whose summary is the row's item.
      def lc_list_disclosure(title, subtitle:, icon:, tone:, open:, attributes:, &block)
        chevron = lc_icon("chevron-down", variant: :mini, data: { slot: "collapsible-indicator" })
        defaults = { class: "lc-list-row lc-list-row--padding-none lc-collapsible", open: open, data: { slot: "list-row", controller: "lc-collapsible", action: "click->lc-collapsible#toggle" } }
        lc_list_li(attributes) do |row|
          tag.details(**lc_attributes(defaults, row)) do
            safe_join([
              lc_list_item(title, subtitle: subtitle, icon: icon, tone: tone, as: :summary, data: { slot: "collapsible-summary" }) { chevron },
              tag.div((lc_list_within(false) { capture(&block) } if block), data: { slot: "collapsible-content" })
            ])
          end
        end
      end

      def lc_list_item_content(title, subtitle, icon)
        glyph = (icon.is_a?(ActiveSupport::SafeBuffer) ? icon : lc_icon(icon)) if icon.present?
        text = [ tag.span(title, data: { slot: "list-title" }), (tag.span(subtitle, data: { slot: "list-subtitle" }) if subtitle.present?) ].compact
        safe_join([ (tag.span(glyph, aria: { hidden: true }, data: { slot: "list-icon" }) if glyph), tag.span(safe_join(text), data: { slot: "list-text" }) ].compact)
      end

      # Rows read whether they sit directly in an lc_list_group; a row's own content does not.
      def lc_list_within(group)
        previous, @_lc_list_group = @_lc_list_group, group
        yield
      ensure
        @_lc_list_group = previous
      end

      # A row directly in a group is a list item. hidden: moves to the <li>, so a hidden row leaves
      # no gap. It yields the row's attributes.
      def lc_list_li(attributes)
        attributes = lc_normalize_attributes(attributes)
        return yield(attributes) unless @_lc_list_group

        tag.li(yield(attributes.except(:hidden)), hidden: attributes[:hidden])
      end
  end
end
