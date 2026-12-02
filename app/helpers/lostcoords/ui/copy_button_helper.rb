require_relative "button_helper"

module Lostcoords::Ui
  module CopyButton
    extend Component
    component classes: %w[lc-copy], slots: %w[copy-button copy-content], controllers: %w[lc-copy], events: %w[lc-copy:copied lc-copy:error]
    argument :label, "Its text; \"Copy\" by default"
    option :value, "The text it copies"
    option :source, "The id of the element whose text it copies, instead of value:"
    option :copied_label, "What it says once copied", default: -> { Support.t("lostcoords.ui.copy_button.copied") }
    option :error_label, "What it says when copying failed", default: -> { Support.t("lostcoords.ui.copy_button.retry") }
    option :reset_after, "Milliseconds before it reads as before", default: 2000
    flag :icon_only, "An icon button, ghost unless variant: says otherwise; the label stays its name"
    option :variant, "As on lc_button; secondary, or ghost with icon_only:", Button.values(:variant), default: nil
    option :size, "As on lc_button", Button.values(:size), default: :md
  end

  module CopyButtonHelper
    # Copies a value or an element's text, and says so for two seconds.
    def lc_copy_button(label = nil, **options)
      CopyButton.parse(options) => [ { value:, source:, copied_label:, error_label:, reset_after:, icon_only:, variant:, size: }, attributes ]
      raise ArgumentError, "Provide either value: or source:" unless value.nil? != source.nil?
      raise ArgumentError, "source: must be a nonblank element ID" if !source.nil? && source.blank?
      raise ArgumentError, "reset_after: must be a positive number of milliseconds" unless reset_after.is_a?(Numeric) && reset_after.finite? && reset_after.positive?

      label ||= lc_t("lostcoords.ui.copy_button.label")
      variant ||= icon_only ? :ghost : :secondary
      look = icon_only ? { class: lc_icon_button_classes(size: size, variant: variant), data: { slot: "icon-button" } } : lc_button_root(variant: variant, tone: :default, size: size, block: false)
      wiring = { type: "button", aria: { label: label }, data: { action: "lc-copy#copy", lc_copy_target: "button" } }
      button = lc_attributes(lc_attributes(look, wiring), attributes, { type: "button" })
      raise ArgumentError, "A copy button requires a nonblank accessible label" if button.dig(:aria, :label).blank?

      states = [ [ :idle, "document-duplicate", label ], [ :copied, "check", copied_label ], [ :error, "arrow-path", error_label ] ]
      contents = states.map do |state, icon, text|
        tag.span(safe_join([ lc_icon(icon), (tag.span(text) unless icon_only) ].compact), aria: { hidden: true }, data: { slot: "copy-content", copy_state: state, icon: ("inline-start" unless icon_only) })
      end
      status = tag.span(class: "lc-sr-only", role: "status", aria: { atomic: true }, data: { lc_copy_target: "status", copied: copied_label, error: lc_t("lostcoords.ui.copy_button.error") })
      root = { class: "lc-copy", data: { slot: "copy-button", controller: "lc-copy", state: "idle", lc_copy_value_value: value, lc_copy_source_value: source, lc_copy_reset_after_value: reset_after } }
      tag.span(safe_join([ tag.button(safe_join(contents), **button), status ]), **root)
    end
  end
end
