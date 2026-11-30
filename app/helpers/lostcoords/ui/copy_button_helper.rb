module Lostcoords::Ui
  module CopyButtonHelper
    # Copies value:, or the text of the element whose id is source:, and says so for two seconds.
    # icon_only: true renders an icon button, ghost unless variant: says otherwise; label stays its
    # accessible name.
    def lc_copy_button(label = nil, value: nil, source: nil, copied_label: nil, error_label: nil, reset_after: 2000, icon_only: false, variant: nil, size: :md, **attributes)
      raise ArgumentError, "Provide either value: or source:" unless value.nil? != source.nil?
      raise ArgumentError, "source: must be a nonblank element ID" if !source.nil? && source.blank?
      raise ArgumentError, "reset_after: must be a positive number of milliseconds" unless reset_after.is_a?(Numeric) && reset_after.finite? && reset_after.positive?

      label ||= lc_t("lostcoords.ui.copy_button.label")
      copied_label ||= lc_t("lostcoords.ui.copy_button.copied")
      error_label ||= lc_t("lostcoords.ui.copy_button.retry")
      variant ||= icon_only ? :ghost : :secondary
      look = icon_only ? { class: lc_icon_button_classes(size: size, variant: variant), data: { slot: "icon-button" } } : lc_button_root(variant, :default, size, false)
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
