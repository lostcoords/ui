require_relative "button_helper"

module Lostcoords::Ui
  module CopyButton
    extend Component
    component classes: %w[lc-copy lc-copy--block lc-copy--icon-until-lg lc-copy--icon-until-md lc-copy--icon-until-sm], utilities: %w[lc-copy-icon], slots: %w[copy copy-content copy-fallback copy-label copy-text],
      attributes: %w[data-lc-copy-reset-after data-lc-copy-share data-lc-copy-source data-lc-copy-status data-lc-copy-swap data-lc-copy-value]
    event "lc-copy:before-share", "The share sheet is about to open; cancel it to copy instead", detail: { data: "The ShareData offered" }, cancelable: true
    event "lc-copy:copied", "The text is on the clipboard", detail: { text: "The text copied" }
    event "lc-copy:error", "Neither sharing nor copying worked", detail: { error: "The error thrown" }
    event "lc-copy:shared", "The share sheet was used", detail: { data: "The ShareData shared" }
    element :span
    # Its icons, one per state, drawn in one <svg>: the stylesheet shows the state's.
    ICONS = { idle: "document-duplicate", copied: "check", error: "arrow-path" }.freeze
    SHARE_ICON = "arrow-up-on-square"
    SHARE_KEYS = %i[title text url].freeze
    argument :label, "Its text; \"Copy\" by default, \"Share\" with share:"
    option :value, "The text it copies"
    option :source, "The id of the element whose text it copies, instead of value:"
    option :share, "{ title:, text:, url: } for the device's share sheet, where the browser has one; elsewhere it copies value:, which is url: or text: by default", allow_nil: true
    option :copied_label, "What it says once copied", default: -> { Support.t("lostcoords.ui.copy_button.copied") }
    option :copied_status, "What a screen reader hears once copied, such as \"Link copied\"; copied_label: by default. The button holds the width of its longest label, so a long status here keeps it narrow", default: nil
    option :error_label, "What it says when copying failed", default: -> { Support.t("lostcoords.ui.copy_button.retry") }
    option :reset_after, "Milliseconds before it reads as before", default: 2000
    option :icon_only, "true for an icon button, ghost unless variant: says otherwise; the label stays its name", [ false, true ]
    option :icon_only_until, "Shows only the icon, as a square button, below this breakpoint, where icon_only: does at every width; the label stays its name", [ :sm, :md, :lg ], default: nil
    option :icon, "The Heroicon it rests on; document-duplicate to copy, arrow-up-on-square to share"
    flag :block, "Fills the width of its row"
    flag :keep_label, "Shows its label in every state, the icon alone saying copied or failed and the status saying it in words, so the button keeps its label's width"
    option :variant, "As on lc_button; secondary, or ghost with icon_only:", Button.values(:variant), default: nil
    option :size, "As on lc_button", Button.values(:size), default: :md
    option :button_attributes, "Attributes for the <button> inside, such as disabled: or form:; class: and the rest land on the root around it and the fallback field", default: {}
    removed :icon_only, "use icon_only_until: :sm", "0.25.0", value: :narrow
    aria "role=status", "Reads out that the text was copied, or that copying failed"
    aria "aria-busy", "On the button while it copies, or while the share sheet is open"
    aria "readonly", "Where the clipboard refuses, a read-only field beside the button holds the text, selected, until the next press"
  end

  module CopyButtonHelper
    # Copies a value or an element's text, and says so for two seconds. It carries no controller:
    # `import "lostcoords/ui"` copies from one click listener on the document, and the button holds
    # one content, whose icon and label follow its data-state.
    def lc_copy_button(label = nil, **options)
      CopyButton.parse(options) => [ { value:, source:, share:, copied_label:, copied_status:, error_label:, reset_after:, icon_only:, icon_only_until:, icon:, block:, keep_label:, variant:, size:, button_attributes: }, attributes ]
      share = lc_copy_share!(share) unless share.nil?
      value = share[:url] || share[:text] if share && value.nil? && source.nil?
      raise ArgumentError, "Provide either value: or source:" unless value.nil? != source.nil?
      raise ArgumentError, "source: must be a nonblank element ID" if !source.nil? && source.blank?
      raise ArgumentError, "reset_after: must be a positive number of milliseconds" unless reset_after.is_a?(Numeric) && reset_after.finite? && reset_after.positive?
      raise ArgumentError, "block: fills the row with a labelled button; an icon_only: button keeps its size" if block && (icon_only || icon_only_until)
      raise ArgumentError, "keep_label: keeps a visible label; an icon_only: true button has none" if keep_label && icon_only
      raise ArgumentError, "icon_only_until: shows an icon below a breakpoint; icon_only: true is an icon at every width" if icon_only && icon_only_until

      label ||= lc_t(share ? "lostcoords.ui.copy_button.share" : "lostcoords.ui.copy_button.label")
      only_icon = icon_only == true
      variant ||= only_icon ? :ghost : :secondary
      look = only_icon ? { class: lc_icon_button_classes(size: size, variant: variant), data: { slot: "icon-button" } } : lc_button_root(variant: variant, tone: :default, size: size, block: block)
      button = lc_attributes(lc_attributes(look, { type: "button", aria: { label: label } }), button_attributes, { type: "button" })
      raise ArgumentError, "A copy button requires a nonblank accessible label" if button.dig(:aria, :label).blank?

      # One content: the state's icon and, with a label, the state's label beside it. The labels of
      # the other two states hold the button at the widest of the three (copy-button.css); with
      # keep_label: it has no others, and holds its label in every state.
      content = if only_icon
        tag.span(lc_copy_icon(share, icon), aria: { hidden: true }, data: { slot: "copy-content" })
      else
        text = tag.span(label, data: { slot: "copy-text" })
        tag.span(tag.span(safe_join([ lc_copy_icon(share, icon), text ]), data: { slot: "copy-label" }), aria: { hidden: true },
          data: { slot: "copy-content", icon: "inline-start", idle: label, copied: (copied_label unless keep_label), error: (error_label unless keep_label) })
      end
      status = tag.span(class: "lc-sr-only", role: "status", aria: { atomic: true }, data: { lc_copy_status: "", copied: copied_status.presence || copied_label, error: lc_t("lostcoords.ui.copy_button.error") })
      root = { class: lc_class("lc-copy", (:block if block), (:"icon-until-#{icon_only_until}" if icon_only_until)),
        data: { slot: "copy", state: "idle", lc_copy_value: value, lc_copy_source: source, lc_copy_share: share, lc_copy_reset_after: reset_after } }
      # Where the clipboard refuses, copy.js shows the text here, selected, to copy by hand. A
      # source: is on the page already, and copy.js selects it instead.
      fallback = tag.input(type: "text", readonly: true, hidden: true, autocomplete: "off", spellcheck: false, class: lc_class("lc-input", (size unless size == :md)),
        aria: { label: lc_t("lostcoords.ui.copy_button.fallback") }, data: { slot: "copy-fallback" }) if source.nil?
      tag.span(safe_join([ fallback, tag.button(content, **button), status ].compact), **lc_attributes(root, attributes))
    end

    private
      # One <svg> with each state's icon in it, its paths marked with their state. A share button's
      # resting icon is the share sheet's, unless icon: names another.
      def lc_copy_icon(share = nil, icon = nil)
        names = CopyButton::ICONS.merge(idle: icon.presence || (share ? CopyButton::SHARE_ICON : CopyButton::ICONS[:idle]))
        icons = names.map { |state, name| [ state, Icons.fetch(name, :outline) ] }
        body = icons.map { |state, icon| icon.fetch("body").gsub("<path ", %(<path data-copy-state="#{state}" )) }.join
        tag.svg(body.html_safe, **icons.first.last.fetch("attributes").merge("class" => "lc-icon"))
      end

      # What navigator.share takes: a title, a text and a URL, at least a text or a URL.
      def lc_copy_share!(share)
        raise ArgumentError, "share: must be a Hash of title:, text: and url:" unless share.is_a?(Hash)

        share = share.transform_keys(&:to_sym)
        unknown = share.keys - CopyButton::SHARE_KEYS
        raise ArgumentError, "Unknown share: keys #{unknown.map(&:inspect).join(', ')}; share: takes title:, text: and url:" if unknown.any?

        share = share.transform_values { |part| part.to_s.presence }.compact
        raise ArgumentError, "share: needs a nonblank url: or text:" unless share[:url] || share[:text]

        share
      end
  end
end
