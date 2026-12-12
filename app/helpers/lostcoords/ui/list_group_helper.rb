require_relative "typography_helper"

module Lostcoords::Ui
  module ListSection
    extend Component
    component classes: %w[lc-list-section], slots: %w[list-section list-section-footnote list-section-heading]
    element :section
    argument :heading, "The heading over the group"
    option :footnote, "A note under the group"
    option :level, "The heading's level", Heading.values(:level)
  end

  module ListGroup
    extend Component
    component classes: %w[lc-list-group lc-list-group--plain], slots: %w[list-group]
    element :ul
    option :variant, "plain drops the rows' panels: rows on the surface around them, a hairline apart, for a list inside a popover, a dialog or a card", %i[grouped plain]
  end

  module ListRow
    extend Component
    component classes: %w[lc-list-row lc-list-row--destructive lc-list-row--padding-lg lc-list-row--padding-none lc-list-row--padding-sm],
      slots: %w[list-row]
    element :div, :details, option: :as
    argument :title, "The row's main line; without one the block is the whole row"
    argument :block, "The row's trailing content, or all of it without a title"
    option :subtitle, "A second line under the title"
    option :icon, "A Heroicon name, or your own markup such as a logo"
    option :href, "Makes it a link: with a title the title is the link and covers the row, so the block can hold controls of its own; without one the row is the <a>"
    option :link_attributes, "With a title and href:, attributes for the title's link, such as data: { turbo_frame: \"_top\" }", default: {}
    option :padding, "Its padding above and below: sm a step less, for a dense list, lg a step more; its sides stay, so its text lines up with the group's other rows and heading. none drops it all, for content that pads itself", %i[md sm lg none]
    option :tone, "destructive is the row that deletes or leaves: destructive ink, and a destructive hover on a link or button", %i[default destructive]
    flag :collapsible, "Makes a titled row a disclosure: the row is its summary with a chevron that turns, and the block opens below it"
    flag :open, "Starts a collapsible row open"
    option :as, "The row's element otherwise, such as :label around a switch or :button for a row that is one action", default: :div
  end

  module ListChoice
    extend Component
    component classes: %w[lc-list-choice], slots: %w[list-choice-check]
    element :label
    argument :title, "The row's main line; or pass a block"
    option :name, "The input's name", required: true
    option :value, "The input's value", required: true
    flag :checked, "Starts chosen"
    option :type, "A radio, or a checkbox for a choice of several", %i[radio checkbox]
    option :subtitle, "As on lc_list_row"
    option :icon, "As on lc_list_row"
    flag :disabled, "Disables its hidden input"
    option :input_attributes, "Attributes for the hidden input", default: {}
  end

  module ListField
    extend Component
    component classes: %w[lc-list-field], slots: %w[list-field list-field-grid list-field-label list-field-text]
    element :div, option: :as
    argument :label, "The label column's text, which names the control"
    argument :block, "The control"
    option :icon, "Stands for the label in a narrow row; the label stays the accessible name"
    option :id, "Makes the label a <label> for the control with this id"
    option :variant, "plain drops the row's panel, for a field drawn inside another element, such as a collapsible's summary", %i[surface plain]
    option :as, "fieldset names a group of controls with a legend; span sits inside phrasing content", %i[div fieldset span]
  end

  module ListItem
    extend Component
    component classes: %w[lc-list-item lc-list-item--destructive], slots: %w[list-item list-item-icon list-item-link list-item-subtitle list-item-text list-item-title]
    element :div, option: :as
    argument :title, "Its main line"
    argument :block, "Its trailing content"
    option :subtitle, "As on lc_list_row"
    option :icon, "As on lc_list_row"
    option :link, "Links the title to this URL and stretches the link over the row it sits in"
    option :link_attributes, "Attributes for the title's link", default: {}
    option :tone, "As on lc_list_row", %i[default destructive]
    option :as, "The element; :button makes it one action filling its row", default: :div
  end

  module ListGroupHelper
    # A titled group of list rows: the heading, then the block, then an optional footnote. The block
    # holds lc_list_group and anything that belongs with it, such as the form that wraps the rows.
    def lc_list_section(heading, **options, &block)
      ListSection.parse(options) => [ { footnote:, level: }, attributes ]
      lc_label!(heading, :heading)

      heading_id = "#{attributes[:id]}-heading" if attributes[:id]
      tag.section(**lc_attributes({ class: "lc-list-section", aria: { labelledby: heading_id }, data: { slot: "list-section" } }, attributes)) do
        safe_join([
          content_tag("h#{level}", heading, id: heading_id, data: { slot: "list-section-heading" }),
          (capture(&block) if block),
          (tag.p(footnote, data: { slot: "list-section-footnote" }) if footnote.present?)
        ].compact)
      end
    end

    # Rows as in iOS settings: each row is its own card-coloured panel, a hairline apart, and the
    # group rounds its corners. It is a list: lc_list_row, lc_list_choice and lc_list_field wrap
    # themselves in an <li> inside it. Anything else in the block goes in lc_list_row(padding: :none)
    # { … }, which makes it one item and keeps rows nested in it from becoming items. A Turbo
    # Stream that appends a row from outside the group appends the <li> too. A set of lc_list_choice
    # rows that needs a name sits in an element with role="radiogroup" around the group.
    def lc_list_group(**options, &block)
      ListGroup.parse(options) => [ { variant: }, attributes ]
      raise ArgumentError, "a list group is a list; put role: on an element around it, such as a radiogroup" if attributes.key?(:role)

      rows = lc_list_within(true) { capture(&block) if block }
      tag.ul(rows, **lc_attributes({ class: lc_class("lc-list-group", (variant unless variant == :grouped)), role: "list", data: { slot: "list-group" } }, attributes))
    end

    # With a title, the row lays out icon:, the title and subtitle, then the block as its trailing
    # content. Without one, the block is the whole row.
    def lc_list_row(title = nil, **options, &block)
      ListRow.parse(options) => [ { subtitle:, icon:, href:, link_attributes:, padding:, tone:, collapsible:, open:, as: }, attributes ]
      raise ArgumentError, "collapsible: is a titled row's disclosure; give it a title, and no href: or as:" if collapsible && (title.blank? || href || as != :div)
      raise ArgumentError, "open: is for a collapsible row" if open && !collapsible
      raise ArgumentError, "link_attributes: are for a titled row's link; a row with no title is the link, so pass them on the row" if link_attributes.present? && (title.blank? || !href)
      return lc_list_disclosure(title, subtitle:, icon:, tone:, open:, attributes:, &block) if collapsible
      return lc_list_li(attributes) { |row| lc_list_item(title, subtitle: subtitle, icon: icon, link: href, link_attributes: link_attributes, tone: tone, as: as, **lc_attributes({ class: "lc-list-row", data: { slot: "list-row" } }, row), &block) } if title.present?
      raise ArgumentError, "a row with no title is the link itself; drop as:" if href && as != :div

      classes = lc_class("lc-list-row", (:"padding-#{padding}" unless padding == :md), (tone unless tone == :default))
      lc_list_li(attributes) do |row|
        content_tag((href ? :a : as), (lc_list_within(false) { capture(&block) } if block), **lc_attributes({ href: href, class: classes, data: { slot: "list-row" } }, row))
      end
    end

    # A row that is one choice: a label around a hidden radio or checkbox. The row shows title,
    # subtitle: and icon:, or the block, then a check while it is chosen.
    def lc_list_choice(title = nil, **options, &block)
      ListChoice.parse(options) => [ { name:, value:, checked:, disabled:, type:, subtitle:, icon:, input_attributes: }, attributes ]
      lc_label!(name, :name)
      raise ArgumentError, "a list choice needs value:" if value.nil?
      raise ArgumentError, "a list choice takes a title or a block, not both" if title.present? && block
      raise ArgumentError, "a list choice needs a title or a block" unless title.present? || block

      lc_list_li(attributes) do |row|
        input = { type: type, name: name, value: value, checked: checked, disabled: disabled, class: "lc-sr-only" }
        content = block ? lc_list_within(false) { capture(&block) } : lc_list_item_content(title, subtitle, icon)
        tag.label(**lc_attributes({ class: "lc-list-row lc-list-choice", data: { slot: "list-row" } }, row)) do
          safe_join([ tag.input(**lc_attributes(input, input_attributes)), content, lc_icon("check", variant: :mini, data: { slot: "list-choice-check" }) ])
        end
      end
    end

    # A form row: a label column, then the block as the control. The row fills and shows the focus
    # ring while a :plain input inside it has focus.
    def lc_list_field(label, **options, &block)
      ListField.parse(options) => [ { icon:, id:, variant:, as: }, attributes ]
      lc_label!(label, :label)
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
    # button that opens an editor.
    def lc_list_item(title, **options, &block)
      ListItem.parse(options) => [ { subtitle:, icon:, link:, link_attributes:, tone:, as: }, attributes ]
      lc_label!(title, :title)
      raise ArgumentError, "link_attributes: are for the title's link; give the item a link:" if link_attributes.present? && !link
      title = link_to(title, link, lc_attributes({ class: "lc-link lc-link--stretch", data: { slot: "list-item-link" } }, link_attributes)) if link
      defaults = { class: lc_class("lc-list-item", (tone unless tone == :default)), type: ("button" if as.to_s == "button"), data: { slot: "list-item" } }
      content_tag(as, **lc_attributes(defaults, attributes)) do
        safe_join([ lc_list_item_content(title, subtitle, icon), (lc_list_within(false) { capture(&block) } if block) ].compact)
      end
    end

    private
      # A row that opens: a <details> on the row's surface whose summary is the row's item.
      def lc_list_disclosure(title, subtitle:, icon:, tone:, open:, attributes:, &block)
        chevron = lc_icon("chevron-down", variant: :mini, data: { slot: "collapsible-indicator" })
        defaults = { class: "lc-list-row lc-list-row--padding-none lc-collapsible", open: open, data: { slot: "list-row" } }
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
        text = [ tag.span(title, data: { slot: "list-item-title" }), (tag.span(subtitle, data: { slot: "list-item-subtitle" }) if subtitle.present?) ].compact
        safe_join([ (tag.span(glyph, aria: { hidden: true }, data: { slot: "list-item-icon" }) if glyph), tag.span(safe_join(text), data: { slot: "list-item-text" }) ].compact)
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
